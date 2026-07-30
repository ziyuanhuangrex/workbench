import { HttpStatus, Injectable } from '@nestjs/common'
import { FileAsset, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateFileAssetDto } from './dto/create-file-asset.dto'
import { ListFileAssetsQueryDto } from './dto/list-file-assets-query.dto'
import { UpdateFileAssetDto } from './dto/update-file-asset.dto'
import { FileAssetRepository } from './file-asset.repository'
import { OperationAuditContext } from '../operation-audit/operation-audit.constants'
import { OperationAuditService } from '../operation-audit/operation-audit.service'

@Injectable()
export class FileAssetService {
  constructor(
    private readonly fileAssetRepository: FileAssetRepository,
    private readonly logger: BackendLoggerService,
    private readonly operationAuditService?: OperationAuditService,
  ) {}

  async list(query: ListFileAssetsQueryDto): Promise<PaginatedResponse<FileAsset>> {
    const where = this.buildListWhere(query)
    const total = await this.fileAssetRepository.count(where)
    const items = await this.fileAssetRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<FileAsset> {
    const fileAsset = await this.fileAssetRepository.findActiveById(id)

    if (!fileAsset) {
      throw this.notFoundException(id)
    }

    return fileAsset
  }

  async create(dto: CreateFileAssetDto): Promise<FileAsset> {
    await this.ensureStorageKeyIsAvailable(dto.storageKey)

    const fileAsset = await this.fileAssetRepository.create({
      name: dto.name,
      originalFilename: dto.originalFilename,
      extension: dto.extension,
      mimeType: dto.mimeType,
      size: dto.size,
      storageType: dto.storageType,
      storageKey: dto.storageKey,
      checksum: dto.checksum ?? null,
      status: dto.status,
      owner: dto.owner,
      description: dto.description ?? null,
      isEnabled: dto.isEnabled,
    })

    this.logger.log(`File asset created: ${fileAsset.id}`, 'FileAsset')

    return fileAsset
  }

  async update(id: string, dto: UpdateFileAssetDto): Promise<FileAsset> {
    const current = await this.findById(id)

    if (dto.storageKey && dto.storageKey !== current.storageKey) {
      await this.ensureStorageKeyIsAvailable(dto.storageKey, id)
    }

    const updatedCount = await this.fileAssetRepository.updateWithVersion(id, dto.version, {
      name: dto.name,
      originalFilename: dto.originalFilename,
      extension: dto.extension,
      mimeType: dto.mimeType,
      size: dto.size,
      storageType: dto.storageType,
      storageKey: dto.storageKey,
      checksum: dto.checksum === undefined ? undefined : dto.checksum,
      status: dto.status,
      owner: dto.owner,
      description: dto.description === undefined ? undefined : dto.description,
      isEnabled: dto.isEnabled,
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    return this.findById(id)
  }

  async delete(id: string, version: number, auditContext?: OperationAuditContext): Promise<void> {
    const current = await this.findById(id)
    const linkedCount = await this.fileAssetRepository.countActivePackageFiles(id)

    if (linkedCount > 0) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_ASSET_IN_USE,
        message: `该文件已被 ${linkedCount} 个知识包使用，请先从相关知识包中移除`,
        details: [{ linkedPackageCount: linkedCount }],
        logContext: { id, linkedPackageCount: linkedCount },
      })
    }

    const deletedCount = await this.fileAssetRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      const currentLinkedCount = await this.fileAssetRepository.countActivePackageFiles(id)
      if (currentLinkedCount > 0) {
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.FILE_ASSET_IN_USE,
          message: `该文件已被 ${currentLinkedCount} 个知识包使用，请先从相关知识包中移除`,
          details: [{ linkedPackageCount: currentLinkedCount }],
          logContext: { id, linkedPackageCount: currentLinkedCount },
        })
      }
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`File asset soft deleted: ${id}`, 'FileAsset')
    if (auditContext) {
      await this.operationAuditService?.recordSuccess({
        context: auditContext,
        action: 'file-asset:soft-delete',
        resourceType: 'file-asset',
        resourceId: current.id,
        summary: '软删除未关联文件资产',
        metadata: { fileAssetId: current.id, version },
      })
    }
  }

  private buildListWhere(query: ListFileAssetsQueryDto): Prisma.FileAssetWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.FileAssetWhereInput = {
      deletedAt: null,
    }

    if (query.status) {
      where.status = query.status
    }

    if (query.isEnabled !== undefined) {
      where.isEnabled = query.isEnabled
    }

    if (!trimmedKeyword) {
      return where
    }

    where.OR = [
      {
        name: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        originalFilename: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        description: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        storageKey: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private async ensureStorageKeyIsAvailable(storageKey: string, currentId?: string): Promise<void> {
    const existing = await this.fileAssetRepository.findByStorageKey(storageKey)

    if (!existing || existing.id === currentId) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'File asset storage key already exists',
      logContext: {
        storageKey,
        currentId,
      },
    })
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'File asset not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.fileAssetRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'File asset version conflict',
      logContext: {
        id,
        version,
      },
    })
  }
}
