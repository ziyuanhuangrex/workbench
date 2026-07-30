import { createHash } from 'node:crypto'
import { HttpStatus, Injectable } from '@nestjs/common'
import { UploadSession } from '@prisma/client'
import { LocalStorageAdapter } from '../../adapters/storage/local-storage.adapter'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { AppConfigService } from '../../config/app-config.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import type { CurrentUser } from '../auth/interfaces/current-user.interface'
import { InitiateFileUploadDto } from './dto/initiate-file-upload.dto'
import { FileUploadConflictCandidate, FileUploadRepository } from './file-upload.repository'
import { UploadedContentFile } from './interfaces/uploaded-content-file.interface'
import { OperationAuditService } from '../operation-audit/operation-audit.service'

export interface InitiateUploadResponse {
  uploadSessionId: string
  status: string
  expiresAt: Date
  maxSize: number
  storageType: string
  uploadMethod: 'multipart'
  uploadUrl: string
}

export interface UploadContentResponse {
  uploadSessionId: string
  status: string
  actualSize: number
  checksum: string
}

export interface CompleteUploadResponse {
  uploadSessionId: string
  status: string
  fileAsset: {
    id: string
    name: string
    originalFilename: string
    extension: string
    mimeType: string
    size: number
    storageType: string
    checksum: string | null
    owner: string
    status: string
    createdAt: Date
    updatedAt: Date
  }
  fileVersion: {
    id: string
    fileAssetId: string
    versionNumber: number
    originalFilename: string
    extension: string
    mimeType: string
    size: string
    storageType: string
    checksum: string | null
    isCurrent: boolean
    createdBy: string
    createdAt: Date
  }
}

export interface CleanupExpiredUploadSessionsResult {
  scanned: number
  expired: number
  deleted: number
  failed: number
}

export interface UploadConflictDetails {
  originalFilename: string
  extension: string
  mimeType: string
  candidates: FileUploadConflictCandidate[]
}

@Injectable()
export class FileUploadService {
  constructor(
    private readonly fileUploadRepository: FileUploadRepository,
    private readonly storageAdapter: LocalStorageAdapter,
    private readonly appConfigService: AppConfigService,
    private readonly logger: BackendLoggerService,
    private readonly operationAuditService?: OperationAuditService,
  ) {}

  async initiate(dto: InitiateFileUploadDto, currentUser: CurrentUser): Promise<InitiateUploadResponse> {
    const originalFilename = this.normalizeFilename(dto.originalFilename)
    const extension = this.normalizeExtension(dto.extension)
    const mimeType = dto.mimeType.trim()
    const targetFileAssetId = this.normalizeOptionalText(dto.targetFileAssetId)
    const duplicateResolution = dto.duplicateResolution ?? null

    if (targetFileAssetId && duplicateResolution) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Duplicate resolution cannot be combined with a replacement target',
      })
    }

    this.validateFilename(originalFilename)
    this.validateSize(dto.size)
    this.validateExtension(extension)
    this.validateMimeType(mimeType)
    this.validateFilenameExtension(originalFilename, extension)

    if (targetFileAssetId) {
      const targetFileAsset = await this.fileUploadRepository.findActiveFileAssetById(targetFileAssetId)

      if (!targetFileAsset) {
        throw new BusinessException({
          statusCode: HttpStatus.NOT_FOUND,
          code: ERROR_CODES.NOT_FOUND,
          message: 'Target file asset not found',
          logContext: { targetFileAssetId },
        })
      }
    } else if (duplicateResolution !== 'CREATE_NEW') {
      const candidates = await this.findUploadConflicts(originalFilename, extension, mimeType)
      if (candidates.length > 0) {
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.FILE_ASSET_NAME_CONFLICT,
          message: '发现同名同类型文件，请选择替换现有文件或忽略并继续上传',
          details: [{ originalFilename, extension, mimeType, candidates }],
          logContext: { originalFilename, extension, mimeType, candidateCount: candidates.length },
        })
      }
    }

    const target = this.storageAdapter.createUploadTarget({ extension })
    const expiresAt = new Date(Date.now() + this.appConfigService.upload.sessionTtlSeconds * 1000)
    const session = await this.fileUploadRepository.createSession({
      uploaderId: currentUser.id,
      targetFileAssetId,
      originalFilename,
      displayName: this.normalizeOptionalText(dto.displayName),
      description: this.normalizeOptionalText(dto.description),
      changeLog: this.normalizeOptionalText(dto.changeLog),
      duplicateResolution,
      extension,
      mimeType,
      expectedSize: dto.size,
      status: 'PENDING',
      storageType: target.storageType,
      storageKey: target.storageKey,
      expiresAt,
    })

    this.logger.log(`Upload session initiated: sessionId=${session.id}, uploaderId=${currentUser.id}`, 'FileUpload')

    return {
      uploadSessionId: session.id,
      status: session.status,
      expiresAt: session.expiresAt,
      maxSize: this.appConfigService.upload.maxSizeBytes,
      storageType: session.storageType,
      uploadMethod: 'multipart',
      uploadUrl: `/file-uploads/${session.id}/content`,
    }
  }

  async uploadContent(sessionId: string, file: UploadedContentFile | undefined, currentUser: CurrentUser): Promise<UploadContentResponse> {
    if (!file) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.FILE_REQUIRED,
        message: 'File is required',
      })
    }

    const session = await this.getOwnedSession(sessionId, currentUser)
    this.ensureSessionCanReceiveContent(session)
    this.validateUploadedFileAgainstSession(file, session)

    try {
      const checksum = this.createChecksum(file.buffer)
      await this.storageAdapter.write(session.storageKey, file.buffer)
      const metadata = await this.storageAdapter.getMetadata(session.storageKey)

      if (metadata.size !== session.expectedSize) {
        await this.storageAdapter.delete(session.storageKey)
        await this.fileUploadRepository.markFailed(session.id, 'Uploaded file size does not match expected size')
        throw this.invalidUpload('Uploaded file size does not match expected size')
      }

      const updated = await this.fileUploadRepository.markUploading(session.id, {
        actualSize: metadata.size,
        checksum,
      })

      return {
        uploadSessionId: updated.id,
        status: updated.status,
        actualSize: updated.actualSize ?? 0,
        checksum: updated.checksum ?? '',
      }
    } catch (error) {
      await this.storageAdapter.delete(session.storageKey)

      if (error instanceof BusinessException) {
        throw error
      }

      await this.fileUploadRepository.markFailed(session.id, 'File storage failed')
      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.FILE_STORAGE_FAILED,
        message: 'File storage failed',
      })
    }
  }

  async complete(sessionId: string, currentUser: CurrentUser, requestId?: string): Promise<CompleteUploadResponse> {
    const session = await this.getOwnedSession(sessionId, currentUser)

    if (session.status === 'COMPLETED' && session.fileAssetId && session.fileVersionId) {
      const completed = await this.fileUploadRepository.completeSession(session.id, {
        name: session.displayName ?? session.originalFilename,
        owner: currentUser.displayName || currentUser.username,
        createdBy: currentUser.username,
      })

      return this.toCompleteResponse(completed)
    }

    this.ensureSessionCanComplete(session)

    try {
      const exists = await this.storageAdapter.exists(session.storageKey)

      if (!exists) {
        await this.fileUploadRepository.markFailed(session.id, 'Stored object does not exist')
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.FILE_STORAGE_FAILED,
          message: 'Stored object does not exist',
        })
      }

      const metadata = await this.storageAdapter.getMetadata(session.storageKey)

      if (metadata.size !== session.expectedSize || session.actualSize !== session.expectedSize || !session.checksum) {
        await this.fileUploadRepository.markFailed(session.id, 'Upload content is incomplete')
        throw this.invalidUpload('Upload content is incomplete')
      }

      const result = await this.fileUploadRepository.completeSession(session.id, {
        name: session.displayName ?? session.originalFilename,
        owner: currentUser.displayName || currentUser.username,
        createdBy: currentUser.username,
      })

      this.logger.log(`Upload session completed: sessionId=${session.id}, fileAssetId=${result.fileAsset.id}`, 'FileUpload')
      if (session.targetFileAssetId) {
        await this.operationAuditService?.recordSuccess({ context: { actorUserId: currentUser.id, requestId }, action: 'file-version:replace', resourceType: 'file-version', resourceId: result.fileVersion.id, summary: `为已有文件上传新版本 ${result.fileVersion.versionNumber}`, metadata: { fileAssetId: result.fileAsset.id, versionNumber: result.fileVersion.versionNumber } })
      } else if (session.duplicateResolution === 'CREATE_NEW') {
        const conflictCount = (await this.findUploadConflicts(session.originalFilename, session.extension, session.mimeType))
          .filter((candidate) => candidate.fileAssetId !== result.fileAsset.id).length
        await this.operationAuditService?.recordSuccess({
          context: { actorUserId: currentUser.id, requestId },
          action: 'file-upload:duplicate-conflict-override',
          resourceType: 'file-asset',
          resourceId: result.fileAsset.id,
          summary: '用户确认忽略同名文件冲突并创建新文件资产',
          metadata: {
            fileVersionId: result.fileVersion.id,
            conflictCandidateCount: conflictCount,
            resolution: 'CREATE_NEW',
          },
        })
      }

      return this.toCompleteResponse(result)
    } catch (error) {
      if (error instanceof BusinessException) {
        throw error
      }

      if (error instanceof Error && error.message === 'UPLOAD_SESSION_BUSY') {
        throw this.invalidUpload('Upload session is being completed')
      }

      if (error instanceof Error && error.message === 'DUPLICATE_FILE_ASSET') {
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.FILE_ASSET_NAME_CONFLICT,
          message: '发现同名同类型文件，请重新选择替换目标',
        })
      }

      if (error instanceof Error && error.message === 'TARGET_FILE_ASSET_NOT_FOUND') {
        throw new BusinessException({
          statusCode: HttpStatus.NOT_FOUND,
          code: ERROR_CODES.NOT_FOUND,
          message: 'Target file asset not found',
          logContext: { uploadSessionId: session.id },
        })
      }

      this.logger.error(
        `Upload transaction failed: sessionId=${session.id}`,
        error instanceof Error ? error.stack ?? error.message : String(error),
        'FileUpload',
      )

      await this.deleteStoredObjectForSession(session)
      await this.fileUploadRepository.markFailed(session.id, 'Upload transaction failed')
      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.UPLOAD_TRANSACTION_FAILED,
        message: 'Upload transaction failed',
      })
    }
  }

  async cleanupExpiredSessions(now = new Date(), limit = 100): Promise<CleanupExpiredUploadSessionsResult> {
    const safeLimit = Math.max(1, Math.min(500, Math.trunc(limit)))
    const sessions = await this.fileUploadRepository.findExpiredIncompleteSessions(now, safeLimit)
    const result: CleanupExpiredUploadSessionsResult = {
      scanned: sessions.length,
      expired: 0,
      deleted: 0,
      failed: 0,
    }

    for (const session of sessions) {
      try {
        if (await this.storageAdapter.exists(session.storageKey)) {
          await this.deleteStoredObjectForSession(session)
          result.deleted += 1
        }

        await this.fileUploadRepository.markExpired(session.id)
        result.expired += 1
      } catch (error) {
        result.failed += 1
        this.logger.error(
          `Failed to cleanup expired upload session: sessionId=${session.id}`,
          error instanceof Error ? error.message : undefined,
          'FileUpload',
        )
      }
    }

    return result
  }

  private async getOwnedSession(sessionId: string, currentUser: CurrentUser): Promise<UploadSession> {
    const session = await this.fileUploadRepository.findSessionById(sessionId)

    if (!session) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.UPLOAD_SESSION_NOT_FOUND,
        message: 'Upload session not found',
      })
    }

    if (session.uploaderId !== currentUser.id) {
      throw new BusinessException({
        statusCode: HttpStatus.FORBIDDEN,
        code: ERROR_CODES.FORBIDDEN,
        message: 'Cannot access another user upload session',
      })
    }

    if (session.expiresAt.getTime() <= Date.now() && session.status !== 'COMPLETED') {
      await this.fileUploadRepository.markExpired(session.id)
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.UPLOAD_SESSION_EXPIRED,
        message: 'Upload session expired',
      })
    }

    return session
  }

  private async findUploadConflicts(
    originalFilename: string,
    extension: string,
    mimeType: string,
  ): Promise<FileUploadConflictCandidate[]> {
    const candidates = await this.fileUploadRepository.findActiveMatchingFileAssets(extension, mimeType)
    const normalizedFilename = this.normalizeConflictFilename(originalFilename)
    return candidates.filter((candidate) => this.normalizeConflictFilename(candidate.currentFileName) === normalizedFilename)
  }

  private normalizeConflictFilename(value: string): string {
    return String(value ?? '').trim().normalize('NFKC').toLocaleLowerCase()
  }

  private ensureSessionCanReceiveContent(session: UploadSession): void {
    if (!['PENDING', 'UPLOADING'].includes(session.status)) {
      throw this.invalidUpload('Upload session cannot receive content')
    }
  }

  private ensureSessionCanComplete(session: UploadSession): void {
    if (session.status !== 'UPLOADING') {
      throw this.invalidUpload('Upload content has not been uploaded')
    }
  }

  private async deleteStoredObjectForSession(session: UploadSession): Promise<void> {
    if (session.status === 'COMPLETED') {
      return
    }

    await this.storageAdapter.delete(session.storageKey)
  }

  private validateUploadedFileAgainstSession(file: UploadedContentFile, session: UploadSession): void {
    if (file.size <= 0 || file.buffer.length <= 0) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.EMPTY_FILE,
        message: 'Empty file is not allowed',
      })
    }

    if (file.size !== session.expectedSize || file.buffer.length !== session.expectedSize) {
      throw this.invalidUpload('Uploaded file size does not match expected size')
    }

    const actualExtension = this.normalizeExtension(this.inferExtension(file.originalname))

    if (actualExtension !== session.extension || file.mimetype !== session.mimeType) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
        message: 'Uploaded file type does not match upload session',
      })
    }
  }

  private validateSize(size: number): void {
    if (!Number.isInteger(size) || size <= 0) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.EMPTY_FILE,
        message: 'File size must be a positive integer',
      })
    }

    if (size > this.appConfigService.upload.maxSizeBytes) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.FILE_TOO_LARGE,
        message: 'File is too large',
      })
    }
  }

  private validateExtension(extension: string): void {
    if (!this.appConfigService.upload.allowedExtensions.includes(extension)) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
        message: 'Unsupported file extension',
      })
    }
  }

  private validateMimeType(mimeType: string): void {
    if (!this.appConfigService.upload.allowedMimeTypes.includes(mimeType)) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
        message: 'Unsupported MIME type',
      })
    }
  }

  private validateFilename(filename: string): void {
    if (!filename || filename.includes('/') || filename.includes('\\') || filename.includes('\0') || filename.includes('..')) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.INVALID_FILE_NAME,
        message: 'Invalid file name',
      })
    }
  }

  private validateFilenameExtension(filename: string, extension: string): void {
    if (this.normalizeExtension(this.inferExtension(filename)) !== extension) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
        message: 'File extension does not match original filename',
      })
    }
  }

  private invalidUpload(message: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message,
    })
  }

  private createChecksum(content: Buffer): string {
    return createHash('sha256').update(content).digest('hex')
  }

  private normalizeFilename(value: string): string {
    return value.trim()
  }

  private normalizeExtension(value: string): string {
    return value.trim().replace(/^\./, '').toLowerCase()
  }

  private inferExtension(value: string): string {
    const filename = value.trim()
    if (!filename.includes('.')) return ''
    return filename.split('.').pop() ?? ''
  }

  private normalizeOptionalText(value: string | undefined): string | null {
    const text = String(value ?? '').trim()
    return text || null
  }

  private toCompleteResponse(result: {
    uploadSession: UploadSession
    fileAsset: {
      id: string
      name: string
      originalFilename: string
      extension: string
      mimeType: string
      size: number
      storageType: string
      checksum: string | null
      owner: string
      status: string
      createdAt: Date
      updatedAt: Date
    }
    fileVersion: {
      id: string
      fileAssetId: string
      versionNumber: number
      originalFilename: string
      extension: string
      mimeType: string
      size: bigint
      storageType: string
      checksum: string | null
      isCurrent: boolean
      createdBy: string
      createdAt: Date
    }
  }): CompleteUploadResponse {
    return {
      uploadSessionId: result.uploadSession.id,
      status: result.uploadSession.status,
      fileAsset: result.fileAsset,
      fileVersion: {
        ...result.fileVersion,
        size: result.fileVersion.size.toString(),
      },
    }
  }
}
