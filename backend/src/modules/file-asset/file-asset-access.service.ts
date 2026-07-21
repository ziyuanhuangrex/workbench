import { ReadStream } from 'node:fs'
import { HttpStatus, Injectable } from '@nestjs/common'
import { FileAsset, FileVersion } from '@prisma/client'
import { LocalStorageAdapter } from '../../adapters/storage/local-storage.adapter'
import { StoredObjectMetadata } from '../../adapters/storage/storage-adapter.interface'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import type { CurrentUser } from '../auth/interfaces/current-user.interface'
import { FileAssetAccessRepository } from './file-asset-access.repository'
import { buildContentDisposition } from './utils/content-disposition.util'

export type FileAccessAction = 'DOWNLOAD' | 'PREVIEW'

export interface FileAccessDescriptor {
  stream: ReadStream
  headers: Record<string, string | number>
  fileAsset: FileAsset
  fileVersion: FileVersion
}

const PREVIEW_MIME_ALLOWLIST = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'text/plain',
])

@Injectable()
export class FileAssetAccessService {
  constructor(
    private readonly fileAssetAccessRepository: FileAssetAccessRepository,
    private readonly storageAdapter: LocalStorageAdapter,
    private readonly logger: BackendLoggerService,
  ) {}

  async prepareDownload(fileAssetId: string, currentUser: CurrentUser, requestId?: string): Promise<FileAccessDescriptor> {
    return this.prepareFileAccess({
      fileAssetId,
      currentUser,
      requestId,
      action: 'DOWNLOAD',
      disposition: 'attachment',
    })
  }

  async preparePreview(fileAssetId: string, currentUser: CurrentUser, requestId?: string): Promise<FileAccessDescriptor> {
    return this.prepareFileAccess({
      fileAssetId,
      currentUser,
      requestId,
      action: 'PREVIEW',
      disposition: 'inline',
      preview: true,
    })
  }

  async prepareVersionDownload(
    fileAssetId: string,
    fileVersionId: string,
    currentUser: CurrentUser,
    requestId?: string,
  ): Promise<FileAccessDescriptor> {
    return this.prepareFileAccess({
      fileAssetId,
      fileVersionId,
      currentUser,
      requestId,
      action: 'DOWNLOAD',
      disposition: 'attachment',
    })
  }

  async prepareVersionPreview(
    fileAssetId: string,
    fileVersionId: string,
    currentUser: CurrentUser,
    requestId?: string,
  ): Promise<FileAccessDescriptor> {
    return this.prepareFileAccess({
      fileAssetId,
      fileVersionId,
      currentUser,
      requestId,
      action: 'PREVIEW',
      disposition: 'inline',
      preview: true,
    })
  }

  logStreamFailure(params: {
    action: FileAccessAction
    fileAssetId: string
    fileVersionId: string
    requestId?: string
    error: unknown
  }): void {
    this.logger.error(
      `File ${params.action.toLowerCase()} stream failed: fileAssetId=${params.fileAssetId}, fileVersionId=${params.fileVersionId}, requestId=${params.requestId ?? ''}`,
      params.error instanceof Error ? params.error.stack : undefined,
      'FileAssetAccess',
    )
  }

  private async prepareFileAccess(params: {
    fileAssetId: string
    fileVersionId?: string
    currentUser: CurrentUser
    requestId?: string
    action: FileAccessAction
    disposition: 'attachment' | 'inline'
    preview?: boolean
  }): Promise<FileAccessDescriptor> {
    const { fileAsset, fileVersion } = params.fileVersionId
      ? await this.resolveReadableVersion(params.fileAssetId, params.fileVersionId)
      : await this.resolveReadableCurrentVersion(params.fileAssetId)

    if (params.preview && !PREVIEW_MIME_ALLOWLIST.has(fileVersion.mimeType)) {
      throw new BusinessException({
        statusCode: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
        code: ERROR_CODES.UNSUPPORTED_PREVIEW_TYPE,
        message: 'File type does not support inline preview',
        logContext: {
          fileAssetId: params.fileAssetId,
          fileVersionId: fileVersion.id,
          mimeType: fileVersion.mimeType,
        },
      })
    }

    const metadata = await this.getStoredObjectMetadata(fileVersion)
    this.ensureSizeMatches(fileVersion, metadata)

    const stream = await this.openStoredObjectStream(fileVersion)
    await this.recordAccess({
      action: params.action,
      currentUser: params.currentUser,
      fileAsset,
      fileVersion,
      requestId: params.requestId,
      success: true,
    })

    return {
      stream,
      fileAsset,
      fileVersion,
      headers: this.buildHeaders({
        disposition: params.disposition,
        filename: fileVersion.originalFilename || fileAsset.originalFilename || fileAsset.name,
        mimeType: fileVersion.mimeType,
        size: metadata.size,
        preview: Boolean(params.preview),
      }),
    }
  }

  private async resolveReadableCurrentVersion(fileAssetId: string): Promise<{
    fileAsset: FileAsset
    fileVersion: FileVersion
  }> {
    const fileAsset = await this.fileAssetAccessRepository.findActiveAssetWithCurrentVersions(fileAssetId)

    if (!fileAsset) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'File asset not found',
        logContext: { fileAssetId },
      })
    }

    if (!fileAsset.isEnabled || fileAsset.status !== 'ACTIVE') {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_CONTENT_NOT_AVAILABLE,
        message: 'File asset is not available',
        logContext: {
          fileAssetId,
          status: fileAsset.status,
          isEnabled: fileAsset.isEnabled,
        },
      })
    }

    if (fileAsset.storageType === 'METADATA_ONLY') {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_CONTENT_NOT_AVAILABLE,
        message: 'File content is not available',
        logContext: { fileAssetId },
      })
    }

    if (fileAsset.versions.length === 0) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_CURRENT_VERSION_NOT_FOUND,
        message: 'Current file version not found',
        logContext: { fileAssetId },
      })
    }

    if (fileAsset.versions.length > 1) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_VERSION_CONSISTENCY_ERROR,
        message: 'Multiple current file versions found',
        logContext: {
          fileAssetId,
          currentVersionIds: fileAsset.versions.map((version) => version.id),
        },
      })
    }

    const fileVersion = fileAsset.versions[0]

    if (fileVersion.storageType !== 'LOCAL' || !fileVersion.storageKey.trim()) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_CONTENT_NOT_AVAILABLE,
        message: 'File storage is not available',
        logContext: {
          fileAssetId,
          fileVersionId: fileVersion.id,
          storageType: fileVersion.storageType,
        },
      })
    }

    return { fileAsset, fileVersion }
  }

  private async resolveReadableVersion(fileAssetId: string, fileVersionId: string): Promise<{
    fileAsset: FileAsset
    fileVersion: FileVersion
  }> {
    const fileAsset = await this.fileAssetAccessRepository.findActiveAssetWithVersion(fileAssetId, fileVersionId)

    if (!fileAsset) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'File asset not found',
        logContext: { fileAssetId, fileVersionId },
      })
    }

    this.ensureFileAssetAvailable(fileAsset, fileAssetId)

    if (fileAsset.versions.length === 0) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'File version not found',
        logContext: { fileAssetId, fileVersionId },
      })
    }

    const fileVersion = fileAsset.versions[0]
    this.ensureVersionStorageAvailable(fileAssetId, fileVersion)

    return { fileAsset, fileVersion }
  }

  private ensureFileAssetAvailable(fileAsset: FileAsset, fileAssetId: string): void {
    if (!fileAsset.isEnabled || fileAsset.status !== 'ACTIVE') {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_CONTENT_NOT_AVAILABLE,
        message: 'File asset is not available',
        logContext: {
          fileAssetId,
          status: fileAsset.status,
          isEnabled: fileAsset.isEnabled,
        },
      })
    }
  }

  private ensureVersionStorageAvailable(fileAssetId: string, fileVersion: FileVersion): void {
    if (fileVersion.storageType !== 'LOCAL' || !fileVersion.storageKey.trim()) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_CONTENT_NOT_AVAILABLE,
        message: 'File storage is not available',
        logContext: {
          fileAssetId,
          fileVersionId: fileVersion.id,
          storageType: fileVersion.storageType,
        },
      })
    }
  }

  private async getStoredObjectMetadata(fileVersion: FileVersion): Promise<StoredObjectMetadata> {
    try {
      const exists = await this.storageAdapter.exists(fileVersion.storageKey)

      if (!exists) {
        throw new BusinessException({
          statusCode: HttpStatus.NOT_FOUND,
          code: ERROR_CODES.FILE_STORAGE_OBJECT_NOT_FOUND,
          message: 'Stored file object not found',
          logContext: {
            fileVersionId: fileVersion.id,
          },
        })
      }

      return await this.storageAdapter.getMetadata(fileVersion.storageKey)
    } catch (error) {
      if (error instanceof BusinessException) {
        throw error
      }

      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.FILE_STORAGE_FAILED,
        message: 'File storage read failed',
        logContext: {
          fileVersionId: fileVersion.id,
        },
      })
    }
  }

  private ensureSizeMatches(fileVersion: FileVersion, metadata: StoredObjectMetadata): void {
    const expectedSize = Number(fileVersion.size)

    if (metadata.size !== expectedSize) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.FILE_STORAGE_SIZE_MISMATCH,
        message: 'Stored file size does not match metadata',
        logContext: {
          fileVersionId: fileVersion.id,
          expectedSize,
          actualSize: metadata.size,
        },
      })
    }
  }

  private async openStoredObjectStream(fileVersion: FileVersion): Promise<ReadStream> {
    try {
      return await this.storageAdapter.openReadStream(fileVersion.storageKey)
    } catch (error) {
      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.FILE_STORAGE_FAILED,
        message: 'File storage stream failed',
        logContext: {
          fileVersionId: fileVersion.id,
          reason: error instanceof Error ? error.message : 'unknown',
        },
      })
    }
  }

  private buildHeaders(params: {
    disposition: 'attachment' | 'inline'
    filename: string
    mimeType: string
    size: number
    preview: boolean
  }): Record<string, string | number> {
    return {
      'Content-Type': params.mimeType || 'application/octet-stream',
      'Content-Length': params.size,
      'Content-Disposition': buildContentDisposition(params.disposition, params.filename),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': params.preview ? 'private, no-store' : 'private, no-store',
    }
  }

  private async recordAccess(params: {
    action: FileAccessAction
    currentUser: CurrentUser
    fileAsset: FileAsset
    fileVersion: FileVersion
    requestId?: string
    success: boolean
    failureCode?: string
  }): Promise<void> {
    try {
      await this.fileAssetAccessRepository.createAccessLog({
        userId: params.currentUser.id,
        fileAsset: {
          connect: {
            id: params.fileAsset.id,
          },
        },
        fileVersion: {
          connect: {
            id: params.fileVersion.id,
          },
        },
        action: params.action,
        requestId: params.requestId ?? null,
        success: params.success,
        failureCode: params.failureCode ?? null,
      })
    } catch (error) {
      this.logger.error(
        `Failed to write file access log: fileAssetId=${params.fileAsset.id}, fileVersionId=${params.fileVersion.id}, action=${params.action}`,
        error instanceof Error ? error.stack : undefined,
        'FileAssetAccess',
      )
    }
  }
}
