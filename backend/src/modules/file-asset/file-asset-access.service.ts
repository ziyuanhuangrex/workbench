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
import { OfficePreviewConverter } from './office-preview/office-preview.converter'
import { isOfficePreviewSupported, OfficePreviewError } from './office-preview/office-preview.types'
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
    private readonly officePreviewConverter: OfficePreviewConverter,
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

    const officePreview = Boolean(params.preview && isOfficePreviewSupported(fileVersion.mimeType, fileVersion.extension))
    if (params.preview && !officePreview && !PREVIEW_MIME_ALLOWLIST.has(fileVersion.mimeType)) {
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

    if (officePreview) {
      return this.prepareOfficePreview(params, fileAsset, fileVersion)
    }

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

  private async prepareOfficePreview(
    params: {
      fileAssetId: string
      fileVersionId?: string
      currentUser: CurrentUser
      requestId?: string
      action: FileAccessAction
      disposition: 'attachment' | 'inline'
      preview?: boolean
    },
    fileAsset: FileAsset,
    fileVersion: FileVersion,
  ): Promise<FileAccessDescriptor> {
    try {
      const artifact = await this.officePreviewConverter.convert({
        fileVersionId: fileVersion.id,
        version: fileVersion.version,
        extension: fileVersion.extension,
        mimeType: fileVersion.mimeType,
        size: Number(fileVersion.size),
        checksum: fileVersion.checksum,
        storageKey: fileVersion.storageKey,
      })
      const refreshed = params.fileVersionId
        ? await this.resolveReadableVersion(params.fileAssetId, params.fileVersionId)
        : await this.resolveReadableCurrentVersion(params.fileAssetId)

      if (
        refreshed.fileVersion.id !== fileVersion.id
        || refreshed.fileVersion.version !== fileVersion.version
        || refreshed.fileVersion.checksum !== fileVersion.checksum
      ) {
        throw new OfficePreviewError('SOURCE_CHANGED')
      }

      const stream = await this.officePreviewConverter.openReadStream(artifact)
      await this.recordAccess({
        action: 'PREVIEW',
        currentUser: params.currentUser,
        fileAsset: refreshed.fileAsset,
        fileVersion: refreshed.fileVersion,
        requestId: params.requestId,
        success: true,
      })

      return {
        stream,
        fileAsset: refreshed.fileAsset,
        fileVersion: refreshed.fileVersion,
        headers: this.buildHeaders({
          disposition: 'inline',
          filename: this.buildOfficePreviewFilename(refreshed.fileVersion.originalFilename),
          mimeType: 'application/pdf',
          size: artifact.size,
          preview: true,
        }),
      }
    } catch (error) {
      const mappedError = this.mapOfficePreviewError(error, fileAsset.id, fileVersion.id)
      await this.recordAccess({
        action: 'PREVIEW',
        currentUser: params.currentUser,
        fileAsset,
        fileVersion,
        requestId: params.requestId,
        success: false,
        failureCode: mappedError.code,
      })
      throw mappedError
    }
  }

  private mapOfficePreviewError(error: unknown, fileAssetId: string, fileVersionId: string): BusinessException {
    if (error instanceof BusinessException) return error
    const kind = error instanceof OfficePreviewError ? error.kind : 'CONVERSION_FAILED'
    const definitions = {
      NOT_CONFIGURED: [HttpStatus.SERVICE_UNAVAILABLE, ERROR_CODES.OFFICE_PREVIEW_NOT_CONFIGURED, 'Office preview converter is not configured'],
      SOURCE_TOO_LARGE: [HttpStatus.PAYLOAD_TOO_LARGE, ERROR_CODES.OFFICE_PREVIEW_SOURCE_TOO_LARGE, 'Office file is too large for online preview'],
      TIMEOUT: [HttpStatus.GATEWAY_TIMEOUT, ERROR_CODES.OFFICE_PREVIEW_TIMEOUT, 'Office preview conversion timed out'],
      CONVERSION_FAILED: [HttpStatus.UNPROCESSABLE_ENTITY, ERROR_CODES.OFFICE_PREVIEW_CONVERSION_FAILED, 'Office preview conversion failed'],
      INVALID_OUTPUT: [HttpStatus.UNPROCESSABLE_ENTITY, ERROR_CODES.OFFICE_PREVIEW_INVALID_OUTPUT, 'Office preview output is invalid'],
      SOURCE_CHANGED: [HttpStatus.CONFLICT, ERROR_CODES.OFFICE_PREVIEW_SOURCE_CHANGED, 'Office file version changed during preview conversion'],
    } as const
    const [statusCode, code, message] = definitions[kind]
    return new BusinessException({
      statusCode,
      code,
      message,
      logContext: { fileAssetId, fileVersionId, reason: kind },
    })
  }

  private buildOfficePreviewFilename(originalFilename: string): string {
    const base = originalFilename.replace(/\.[^.]+$/, '') || 'preview'
    return `${base}.pdf`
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
