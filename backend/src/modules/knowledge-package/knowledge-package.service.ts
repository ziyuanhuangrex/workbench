import { HttpStatus, Injectable } from '@nestjs/common'
import { KnowledgePackage, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateKnowledgePackageDto } from './dto/create-knowledge-package.dto'
import { ListKnowledgePackagesQueryDto } from './dto/list-knowledge-packages-query.dto'
import { UpdateKnowledgePackageDto } from './dto/update-knowledge-package.dto'
import { KnowledgePackageDetailRecord, KnowledgePackageRepository } from './knowledge-package.repository'
import { OperationAuditContext } from '../operation-audit/operation-audit.constants'
import { OperationAuditService } from '../operation-audit/operation-audit.service'

interface SummaryResponse {
  id: string
  code: string
  name: string
}

interface ProductSummaryResponse extends SummaryResponse {
  category: string
}

interface KnowledgePackageDetailFileResponse {
  packageFileId: string
  displayName: string | null
  sortOrder: number
  isRequired: boolean
  note: string | null
  tags: string[]
  createdAt: Date
  fileAsset: {
    id: string
    name: string
    originalFilename: string
    extension: string
    mimeType: string
    size: string
    status: string
    isEnabled: boolean
    description: string | null
    owner: string
    updatedAt: Date
  }
  currentVersion: {
    id: string
    versionNumber: number
    originalFilename: string
    extension: string
    mimeType: string
    size: string
    checksum: string | null
    changeLog: string | null
    createdBy: string
    createdAt: Date
  } | null
}

export interface KnowledgePackageDetailResponse {
  id: string
  code: string
  name: string
  description: string | null
  owner: string
  status: string
  sortOrder: number
  isEnabled: boolean
  createdAt: Date
  updatedAt: Date
  version: number
  businessScene: SummaryResponse
  businessStage: SummaryResponse
  product: ProductSummaryResponse
  materialType: SummaryResponse
  files: KnowledgePackageDetailFileResponse[]
  fileCount: number
}

@Injectable()
export class KnowledgePackageService {
  constructor(
    private readonly knowledgePackageRepository: KnowledgePackageRepository,
    private readonly logger: BackendLoggerService,
    private readonly operationAuditService?: OperationAuditService,
  ) {}

  async list(query: ListKnowledgePackagesQueryDto): Promise<PaginatedResponse<KnowledgePackage>> {
    const where = this.buildListWhere(query)
    const total = await this.knowledgePackageRepository.count(where)
    const items = await this.knowledgePackageRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<KnowledgePackage> {
    const knowledgePackage = await this.knowledgePackageRepository.findActiveById(id)

    if (!knowledgePackage) {
      throw this.notFoundException(id)
    }

    return knowledgePackage
  }

  async findDetailById(id: string): Promise<KnowledgePackageDetailResponse> {
    const knowledgePackage = await this.knowledgePackageRepository.findActiveDetailById(id)

    if (!knowledgePackage) {
      throw this.notFoundException(id)
    }

    return this.toDetailResponse(knowledgePackage)
  }

  async create(dto: CreateKnowledgePackageDto, auditContext?: OperationAuditContext): Promise<KnowledgePackage> {
    await this.ensureCodeIsAvailable(dto.code)
    await this.ensureRelationsExist({
      businessSceneId: dto.businessSceneId,
      businessStageId: dto.businessStageId,
      productId: dto.productId,
      materialTypeId: dto.materialTypeId,
    })

    const knowledgePackage = await this.knowledgePackageRepository.create({
      code: dto.code,
      name: dto.name,
      description: dto.description ?? null,
      owner: dto.owner,
      status: dto.status,
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
      businessScene: {
        connect: {
          id: dto.businessSceneId,
        },
      },
      businessStage: {
        connect: {
          id: dto.businessStageId,
        },
      },
      product: {
        connect: {
          id: dto.productId,
        },
      },
      materialType: {
        connect: {
          id: dto.materialTypeId,
        },
      },
    })

    this.logger.log(`Knowledge package created: ${knowledgePackage.id}`, 'KnowledgePackage')
    if (auditContext) await this.operationAuditService?.recordSuccess({ context: auditContext, action: 'knowledge-package:create', resourceType: 'knowledge-package', resourceId: knowledgePackage.id, summary: `创建知识包：${knowledgePackage.name}`, metadata: { code: knowledgePackage.code } })

    return knowledgePackage
  }

  async update(id: string, dto: UpdateKnowledgePackageDto, auditContext?: OperationAuditContext): Promise<KnowledgePackage> {
    await this.findById(id)

    await this.ensureRelationsExist({
      businessSceneId: dto.businessSceneId,
      businessStageId: dto.businessStageId,
      productId: dto.productId,
      materialTypeId: dto.materialTypeId,
    })

    const updatedCount = await this.knowledgePackageRepository.updateWithVersion(id, dto.version, {
      name: dto.name,
      description: dto.description === undefined ? undefined : dto.description,
      owner: dto.owner,
      status: dto.status,
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
      businessScene: dto.businessSceneId
        ? {
            connect: {
              id: dto.businessSceneId,
            },
          }
        : undefined,
      businessStage: dto.businessStageId
        ? {
            connect: {
              id: dto.businessStageId,
            },
          }
        : undefined,
      product: dto.productId
        ? {
            connect: {
              id: dto.productId,
            },
          }
        : undefined,
      materialType: dto.materialTypeId
        ? {
            connect: {
              id: dto.materialTypeId,
            },
          }
        : undefined,
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    if (auditContext) await this.operationAuditService?.recordSuccess({ context: auditContext, action: 'knowledge-package:update', resourceType: 'knowledge-package', resourceId: id, summary: `更新知识包：${updated.name}`, metadata: { code: updated.code } })
    return updated
  }

  async delete(id: string, version: number, auditContext?: OperationAuditContext): Promise<void> {
    const current = await this.findById(id)

    const deletedCount = await this.knowledgePackageRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`Knowledge package soft deleted: ${id}`, 'KnowledgePackage')
    if (auditContext) await this.operationAuditService?.recordSuccess({ context: auditContext, action: 'knowledge-package:delete', resourceType: 'knowledge-package', resourceId: id, summary: `删除知识包：${current.name}`, metadata: { code: current.code } })
  }

  private buildListWhere(query: ListKnowledgePackagesQueryDto): Prisma.KnowledgePackageWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.KnowledgePackageWhereInput = {
      deletedAt: null,
    }

    if (query.businessSceneId) {
      where.businessSceneId = query.businessSceneId
    }

    if (query.businessStageId) {
      where.businessStageId = query.businessStageId
    }

    if (query.productId) {
      where.productId = query.productId
    }

    if (query.materialTypeId) {
      where.materialTypeId = query.materialTypeId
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
        code: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        name: {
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
    ]

    return where
  }

  private toDetailResponse(record: KnowledgePackageDetailRecord): KnowledgePackageDetailResponse {
    const files = record.packageFiles.map((packageFile) => {
      const currentVersion = packageFile.fileAsset.versions[0] ?? null

      return {
        packageFileId: packageFile.id,
        displayName: packageFile.displayName,
        sortOrder: packageFile.sortOrder,
        isRequired: packageFile.isRequired,
        note: packageFile.note,
        tags: packageFile.tags,
        createdAt: packageFile.createdAt,
        fileAsset: {
          id: packageFile.fileAsset.id,
          name: packageFile.fileAsset.name,
          originalFilename: packageFile.fileAsset.originalFilename,
          extension: packageFile.fileAsset.extension,
          mimeType: packageFile.fileAsset.mimeType,
          size: packageFile.fileAsset.size.toString(),
          status: packageFile.fileAsset.status,
          isEnabled: packageFile.fileAsset.isEnabled,
          description: packageFile.fileAsset.description,
          owner: packageFile.fileAsset.owner,
          updatedAt: packageFile.fileAsset.updatedAt,
        },
        currentVersion: currentVersion
          ? {
              id: currentVersion.id,
              versionNumber: currentVersion.versionNumber,
              originalFilename: currentVersion.originalFilename,
              extension: currentVersion.extension,
              mimeType: currentVersion.mimeType,
              size: currentVersion.size.toString(),
              checksum: currentVersion.checksum,
              changeLog: currentVersion.changeLog,
              createdBy: currentVersion.createdBy,
              createdAt: currentVersion.createdAt,
            }
          : null,
      }
    })

    return {
      id: record.id,
      code: record.code,
      name: record.name,
      description: record.description,
      owner: record.owner,
      status: record.status,
      sortOrder: record.sortOrder,
      isEnabled: record.isEnabled,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      version: record.version,
      businessScene: record.businessScene,
      businessStage: record.businessStage,
      product: record.product,
      materialType: record.materialType,
      files,
      fileCount: files.length,
    }
  }

  private async ensureCodeIsAvailable(code: string, currentId?: string): Promise<void> {
    const existing = await this.knowledgePackageRepository.findByCode(code)

    if (!existing || existing.id === currentId) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Knowledge package code already exists',
      logContext: {
        code,
        currentId,
      },
    })
  }

  private async ensureRelationsExist(relationIds: {
    businessSceneId?: string
    businessStageId?: string
    productId?: string
    materialTypeId?: string
  }): Promise<void> {
    if (relationIds.businessSceneId) {
      const businessScene = await this.knowledgePackageRepository.findActiveBusinessSceneById(relationIds.businessSceneId)

      if (!businessScene) {
        throw this.relationNotFoundException('Business scene not found', 'businessSceneId', relationIds.businessSceneId)
      }
    }

    if (relationIds.businessStageId) {
      const businessStage = await this.knowledgePackageRepository.findActiveBusinessStageById(relationIds.businessStageId)

      if (!businessStage) {
        throw this.relationNotFoundException('Business stage not found', 'businessStageId', relationIds.businessStageId)
      }
    }

    if (relationIds.productId) {
      const product = await this.knowledgePackageRepository.findActiveProductById(relationIds.productId)

      if (!product) {
        throw this.relationNotFoundException('Product not found', 'productId', relationIds.productId)
      }
    }

    if (relationIds.materialTypeId) {
      const materialType = await this.knowledgePackageRepository.findActiveMaterialTypeById(relationIds.materialTypeId)

      if (!materialType) {
        throw this.relationNotFoundException('Material type not found', 'materialTypeId', relationIds.materialTypeId)
      }
    }
  }

  private relationNotFoundException(message: string, field: string, id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message,
      logContext: {
        field,
        id,
      },
    })
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Knowledge package not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.knowledgePackageRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Knowledge package version conflict',
      logContext: {
        id,
        version,
      },
    })
  }
}
