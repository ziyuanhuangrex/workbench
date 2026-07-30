import { HttpStatus, Injectable } from '@nestjs/common'
import { PackageFile, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreatePackageFileDto } from './dto/create-package-file.dto'
import { ListPackageFilesQueryDto } from './dto/list-package-files-query.dto'
import { ReorderPackageFileDto } from './dto/reorder-package-file.dto'
import { UpdatePackageFileDto } from './dto/update-package-file.dto'
import { PackageFileRepository } from './package-file.repository'
import { OperationAuditContext } from '../operation-audit/operation-audit.constants'
import { OperationAuditService } from '../operation-audit/operation-audit.service'

@Injectable()
export class PackageFileService {
  constructor(
    private readonly packageFileRepository: PackageFileRepository,
    private readonly logger: BackendLoggerService,
    private readonly operationAuditService?: OperationAuditService,
  ) {}

  async list(query: ListPackageFilesQueryDto): Promise<PaginatedResponse<PackageFile>> {
    const where = this.buildListWhere(query)
    const total = await this.packageFileRepository.count(where)
    const items = await this.packageFileRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<PackageFile> {
    const packageFile = await this.packageFileRepository.findActiveById(id)

    if (!packageFile) {
      throw this.notFoundException(id)
    }

    return packageFile
  }

  async create(dto: CreatePackageFileDto, auditContext?: OperationAuditContext): Promise<PackageFile> {
    await this.ensureKnowledgePackageExists(dto.knowledgePackageId)
    await this.ensureFileAssetExists(dto.fileAssetId)
    await this.ensurePackageFileIsAvailable(dto.knowledgePackageId, dto.fileAssetId)

    const tags = this.normalizeTags(dto.tags)
    let packageFile: PackageFile
    try {
      packageFile = await this.packageFileRepository.create({
        knowledgePackage: {
          connect: {
            id: dto.knowledgePackageId,
          },
        },
        fileAsset: {
          connect: {
            id: dto.fileAssetId,
          },
        },
        displayName: this.normalizeOptionalText(dto.displayName),
        sortOrder: dto.sortOrder ?? 0,
        isRequired: dto.isRequired ?? false,
        note: this.normalizeOptionalText(dto.note),
        tags,
        tagSearchText: tags.join(' '),
        createdBy: dto.createdBy,
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new BusinessException({
            statusCode: HttpStatus.CONFLICT,
            code: ERROR_CODES.CONFLICT,
            message: 'Package file relation already exists',
            logContext: { knowledgePackageId: dto.knowledgePackageId, fileAssetId: dto.fileAssetId },
          })
        }
        if (error.code === 'P2003') {
          throw new BusinessException({
            statusCode: HttpStatus.NOT_FOUND,
            code: ERROR_CODES.NOT_FOUND,
            message: 'Knowledge package or file asset not found',
            logContext: { knowledgePackageId: dto.knowledgePackageId, fileAssetId: dto.fileAssetId },
          })
        }
      }
      throw error
    }

    this.logger.log(
      `Package file created: packageFileId=${packageFile.id}, knowledgePackageId=${packageFile.knowledgePackageId}, fileAssetId=${packageFile.fileAssetId}`,
      'PackageFile',
    )
    if (auditContext) await this.operationAuditService?.recordSuccess({ context: auditContext, action: 'package-file:bind', resourceType: 'package-file', resourceId: packageFile.id, summary: '将文件绑定到知识包', metadata: { knowledgePackageId: packageFile.knowledgePackageId, fileAssetId: packageFile.fileAssetId } })

    return packageFile
  }

  async update(id: string, dto: UpdatePackageFileDto): Promise<PackageFile> {
    await this.findById(id)

    const tags = dto.tags === undefined ? undefined : this.normalizeTags(dto.tags)
    const updatedCount = await this.packageFileRepository.updateWithVersion(id, dto.version, {
      displayName: dto.displayName === undefined ? undefined : this.normalizeOptionalText(dto.displayName),
      sortOrder: dto.sortOrder,
      isRequired: dto.isRequired,
      note: dto.note === undefined ? undefined : this.normalizeOptionalText(dto.note),
      tags,
      tagSearchText: tags === undefined ? undefined : tags.join(' '),
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logger.log(`Package file updated: packageFileId=${id}, version=${updated.version}`, 'PackageFile')

    return updated
  }

  async reorder(id: string, dto: ReorderPackageFileDto): Promise<PackageFile> {
    await this.findById(id)

    const updatedCount = await this.packageFileRepository.updateWithVersion(id, dto.version, {
      sortOrder: dto.sortOrder,
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logger.log(`Package file reordered: packageFileId=${id}, sortOrder=${dto.sortOrder}`, 'PackageFile')

    return updated
  }

  async delete(id: string, version: number, auditContext?: OperationAuditContext): Promise<void> {
    const current = await this.findById(id)

    const deletedCount = await this.packageFileRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`Package file soft deleted: packageFileId=${id}, version=${version}`, 'PackageFile')
    if (auditContext) await this.operationAuditService?.recordSuccess({ context: auditContext, action: 'package-file:unbind', resourceType: 'package-file', resourceId: id, summary: '从知识包解绑文件', metadata: { knowledgePackageId: current.knowledgePackageId, fileAssetId: current.fileAssetId } })
  }

  private buildListWhere(query: ListPackageFilesQueryDto): Prisma.PackageFileWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.PackageFileWhereInput = {
      deletedAt: null,
    }

    if (query.knowledgePackageId) {
      where.knowledgePackageId = query.knowledgePackageId
    }

    if (query.fileAssetId) {
      where.fileAssetId = query.fileAssetId
    }

    if (query.isRequired !== undefined) {
      where.isRequired = query.isRequired
    }

    if (!trimmedKeyword) {
      return where
    }

    where.OR = [
      {
        displayName: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        note: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        tagSearchText: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        createdBy: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private async ensureKnowledgePackageExists(knowledgePackageId: string): Promise<void> {
    const knowledgePackage = await this.packageFileRepository.findActiveKnowledgePackageById(knowledgePackageId)

    if (!knowledgePackage) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Knowledge package not found',
        logContext: {
          knowledgePackageId,
        },
      })
    }
  }

  private async ensureFileAssetExists(fileAssetId: string): Promise<void> {
    const fileAsset = await this.packageFileRepository.findActiveFileAssetById(fileAssetId)

    if (!fileAsset) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'File asset not found',
        logContext: {
          fileAssetId,
        },
      })
    }
  }

  private async ensurePackageFileIsAvailable(knowledgePackageId: string, fileAssetId: string): Promise<void> {
    const existing = await this.packageFileRepository.findActiveByPackageAndFile(knowledgePackageId, fileAssetId)

    if (!existing) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Package file relation already exists',
      logContext: {
        knowledgePackageId,
        fileAssetId,
      },
    })
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Package file not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.packageFileRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Package file version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private normalizeOptionalText(value?: string): string | null {
    if (value === undefined) {
      return null
    }

    const trimmed = value.trim()

    return trimmed.length > 0 ? trimmed : null
  }

  private normalizeTags(tags: string[] = []): string[] {
    return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))]
  }
}
