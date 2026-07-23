import { HttpStatus, Injectable } from '@nestjs/common'
import { FileVersion, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { DatabaseService } from '../../infrastructure/database/database.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateFileVersionDto } from './dto/create-file-version.dto'
import { ListFileVersionsQueryDto } from './dto/list-file-versions-query.dto'
import { UpdateFileVersionDto } from './dto/update-file-version.dto'
import { FileVersionRepository } from './file-version.repository'
import { OperationAuditContext } from '../operation-audit/operation-audit.constants'
import { OperationAuditService } from '../operation-audit/operation-audit.service'

export interface FileVersionResponse extends Omit<FileVersion, 'size'> {
  size: string
}

@Injectable()
export class FileVersionService {
  constructor(
    private readonly fileVersionRepository: FileVersionRepository,
    private readonly databaseService: DatabaseService,
    private readonly logger: BackendLoggerService,
    private readonly operationAuditService?: OperationAuditService,
  ) {}

  async list(query: ListFileVersionsQueryDto): Promise<PaginatedResponse<FileVersionResponse>> {
    const where = this.buildListWhere(query)
    const total = await this.fileVersionRepository.count(where)
    const items = await this.fileVersionRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items.map((item) => this.toResponse(item)), query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<FileVersionResponse> {
    const fileVersion = await this.fileVersionRepository.findActiveById(id)

    if (!fileVersion) {
      throw this.notFoundException(id)
    }

    return this.toResponse(fileVersion)
  }

  async create(dto: CreateFileVersionDto): Promise<FileVersionResponse> {
    const fileVersion = await this.databaseService.runInTransaction(async (transactionClient) => {
      await this.ensureFileAssetExists(dto.fileAssetId, transactionClient)
      await this.ensureVersionNumberIsAvailable(dto.fileAssetId, dto.versionNumber, transactionClient)
      await this.ensureStorageKeyIsAvailable(dto.storageKey, undefined, transactionClient)

      if (dto.isCurrent) {
        await this.fileVersionRepository.clearCurrentByFileAssetId(dto.fileAssetId, transactionClient)
      }

      return this.fileVersionRepository.create(
        {
          fileAsset: {
            connect: {
              id: dto.fileAssetId,
            },
          },
          versionNumber: dto.versionNumber,
          originalFilename: dto.originalFilename,
          extension: dto.extension,
          mimeType: dto.mimeType,
          size: this.parseSize(dto.size),
          storageType: dto.storageType,
          storageKey: dto.storageKey,
          checksum: dto.checksum ?? null,
          changeLog: dto.changeLog ?? null,
          isCurrent: dto.isCurrent ?? false,
          createdBy: dto.createdBy,
        },
        transactionClient,
      )
    })

    this.logger.log(
      `File version created: fileVersionId=${fileVersion.id}, fileAssetId=${fileVersion.fileAssetId}, versionNumber=${fileVersion.versionNumber}, isCurrent=${fileVersion.isCurrent}`,
      'FileVersion',
    )

    return this.toResponse(fileVersion)
  }

  async update(id: string, dto: UpdateFileVersionDto): Promise<FileVersionResponse> {
    const current = await this.fileVersionRepository.findActiveById(id)

    if (!current) {
      throw this.notFoundException(id)
    }

    if (dto.storageKey && dto.storageKey !== current.storageKey) {
      await this.ensureStorageKeyIsAvailable(dto.storageKey, id)
    }

    const updatedCount = await this.fileVersionRepository.updateWithVersion(id, dto.version, {
      originalFilename: dto.originalFilename,
      extension: dto.extension,
      mimeType: dto.mimeType,
      size: dto.size === undefined ? undefined : this.parseSize(dto.size),
      storageType: dto.storageType,
      storageKey: dto.storageKey,
      checksum: dto.checksum === undefined ? undefined : dto.checksum,
      changeLog: dto.changeLog === undefined ? undefined : dto.changeLog,
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.fileVersionRepository.findActiveById(id)

    if (!updated) {
      throw this.notFoundException(id)
    }

    this.logger.log(`File version updated: fileVersionId=${id}, version=${updated.version}`, 'FileVersion')

    return this.toResponse(updated)
  }

  async setCurrent(id: string, version: number, auditContext?: OperationAuditContext): Promise<FileVersionResponse> {
    const fileVersion = await this.databaseService.runInTransaction(async (transactionClient) => {
      const current = await this.fileVersionRepository.findActiveById(id, transactionClient)

      if (!current) {
        throw this.notFoundException(id)
      }

      if (current.version !== version) {
        throw this.versionConflictException(id, version)
      }

      if (current.isCurrent) {
        return current
      }

      await this.fileVersionRepository.clearCurrentByFileAssetId(current.fileAssetId, transactionClient)
      const updatedCount = await this.fileVersionRepository.setCurrentWithVersion(id, version, transactionClient)

      if (updatedCount === 0) {
        await this.rejectMissingOrVersionConflict(id, version, transactionClient)
      }

      const updated = await this.fileVersionRepository.findActiveById(id, transactionClient)

      if (!updated) {
        throw this.notFoundException(id)
      }

      return updated
    })

    this.logger.log(
      `File version set current: fileVersionId=${fileVersion.id}, fileAssetId=${fileVersion.fileAssetId}, versionNumber=${fileVersion.versionNumber}, version=${fileVersion.version}`,
      'FileVersion',
    )
    if (auditContext) await this.operationAuditService?.recordSuccess({ context: auditContext, action: 'file-version:set-current', resourceType: 'file-version', resourceId: fileVersion.id, summary: `设置文件版本 ${fileVersion.versionNumber} 为当前版本`, metadata: { fileAssetId: fileVersion.fileAssetId, versionNumber: fileVersion.versionNumber } })

    return this.toResponse(fileVersion)
  }

  async delete(id: string, version: number): Promise<void> {
    await this.fileVersionRepository.findActiveById(id).then((fileVersion) => {
      if (!fileVersion) {
        throw this.notFoundException(id)
      }
    })

    const deletedCount = await this.fileVersionRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`File version soft deleted: fileVersionId=${id}, version=${version}`, 'FileVersion')
  }

  private buildListWhere(query: ListFileVersionsQueryDto): Prisma.FileVersionWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.FileVersionWhereInput = {
      deletedAt: null,
    }

    if (query.fileAssetId) {
      where.fileAssetId = query.fileAssetId
    }

    if (query.isCurrent !== undefined) {
      where.isCurrent = query.isCurrent
    }

    if (!trimmedKeyword) {
      return where
    }

    where.OR = [
      {
        originalFilename: {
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
      {
        changeLog: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private async ensureFileAssetExists(fileAssetId: string, transactionClient?: Prisma.TransactionClient): Promise<void> {
    const fileAsset = await this.fileVersionRepository.findActiveFileAssetById(fileAssetId, transactionClient)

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

  private async ensureVersionNumberIsAvailable(
    fileAssetId: string,
    versionNumber: number,
    transactionClient?: Prisma.TransactionClient,
  ): Promise<void> {
    const existing = await this.fileVersionRepository.findActiveByAssetAndVersionNumber(
      fileAssetId,
      versionNumber,
      transactionClient,
    )

    if (!existing) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'File version number already exists',
      logContext: {
        fileAssetId,
        versionNumber,
      },
    })
  }

  private async ensureStorageKeyIsAvailable(
    storageKey: string,
    currentId?: string,
    transactionClient?: Prisma.TransactionClient,
  ): Promise<void> {
    const existing = await this.fileVersionRepository.findByStorageKey(storageKey, transactionClient)

    if (!existing || existing.id === currentId) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'File version storage key already exists',
      logContext: {
        currentId,
      },
    })
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'File version not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(
    id: string,
    version: number,
    transactionClient?: Prisma.TransactionClient,
  ): Promise<never> {
    const latest = await this.fileVersionRepository.findActiveById(id, transactionClient)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw this.versionConflictException(id, version)
  }

  private versionConflictException(id: string, version: number): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'File version version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private parseSize(size: string): bigint {
    return BigInt(size)
  }

  private toResponse(fileVersion: FileVersion): FileVersionResponse {
    return {
      ...fileVersion,
      size: fileVersion.size.toString(),
    }
  }
}
