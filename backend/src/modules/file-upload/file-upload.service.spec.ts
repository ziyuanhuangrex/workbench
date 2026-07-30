import { HttpStatus } from '@nestjs/common'
import { UploadSession } from '@prisma/client'
import { LocalStorageAdapter } from '../../adapters/storage/local-storage.adapter'
import { AppConfigService } from '../../config/app-config.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CurrentUser } from '../auth/interfaces/current-user.interface'
import { OperationAuditService } from '../operation-audit/operation-audit.service'
import { buildExistingFileAssetVersionUpdate, FileUploadRepository } from './file-upload.repository'
import { FileUploadService } from './file-upload.service'

const currentUser: CurrentUser = {
  id: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
  externalId: null,
  username: 'dev-system-admin',
  displayName: '系统管理员',
  departmentId: null,
  userType: 'INTERNAL',
  status: 'ACTIVE',
  isSystem: false,
  permissionCodes: [],
  authenticationSource: 'DEVELOPMENT',
}

describe('existing FileAsset version identity policy', () => {
  it('preserves FileAsset display and initial-upload identity when a new version becomes current', () => {
    const update = buildExistingFileAssetVersionUpdate({
      existingFileAsset: { owner: '原负责人', description: '原说明' },
      owner: '新负责人',
      description: '新版本说明',
    })

    expect(update).not.toHaveProperty('name')
    expect(update).not.toHaveProperty('originalFilename')
    expect(update).not.toHaveProperty('extension')
    expect(update).not.toHaveProperty('mimeType')
    expect(update).not.toHaveProperty('storageKey')
    expect(update).toEqual(expect.objectContaining({
      status: 'ACTIVE',
      owner: '原负责人',
      description: '新版本说明',
      isEnabled: true,
    }))
  })
})

function createSession(overrides: Partial<UploadSession> = {}): UploadSession {
  return {
    id: '7dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
    uploaderId: currentUser.id,
    targetFileAssetId: null,
    originalFilename: '方案.pdf',
    displayName: '方案',
    description: '上传测试',
    changeLog: null,
    extension: 'pdf',
    mimeType: 'application/pdf',
    expectedSize: 4,
    actualSize: null,
    checksum: null,
    status: 'PENDING',
    storageType: 'LOCAL',
    storageKey: 'uploads/2026/07/17/file.pdf',
    fileAssetId: null,
    fileVersionId: null,
    expiresAt: new Date(Date.now() + 60_000),
    completedAt: null,
    failureReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
    duplicateResolution: overrides.duplicateResolution ?? null,
  }
}

describe('FileUploadService', () => {
  let repository: jest.Mocked<FileUploadRepository>
  let storage: jest.Mocked<LocalStorageAdapter>
  let service: FileUploadService
  let logger: jest.Mocked<BackendLoggerService>
  let operationAuditService: jest.Mocked<OperationAuditService>

  beforeEach(() => {
    repository = {
      createSession: jest.fn(),
      findSessionById: jest.fn(),
      findActiveFileAssetById: jest.fn(),
      findActiveMatchingFileAssets: jest.fn().mockResolvedValue([]),
      markUploading: jest.fn(),
      markFailed: jest.fn(),
      markExpired: jest.fn(),
      findExpiredIncompleteSessions: jest.fn(),
      completeSession: jest.fn(),
    } as unknown as jest.Mocked<FileUploadRepository>
    storage = {
      createUploadTarget: jest.fn(),
      write: jest.fn(),
      exists: jest.fn(),
      getMetadata: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<LocalStorageAdapter>
    const config = {
      upload: {
        storageDriver: 'local',
        localRoot: './var/test-uploads',
        maxSizeBytes: 10,
        allowedExtensions: ['pdf'],
        allowedMimeTypes: ['application/pdf'],
        sessionTtlSeconds: 900,
      },
    } as AppConfigService
    logger = {
      log: jest.fn(),
      error: jest.fn(),
    } as unknown as jest.Mocked<BackendLoggerService>
    operationAuditService = {
      recordSuccess: jest.fn(),
    } as unknown as jest.Mocked<OperationAuditService>

    service = new FileUploadService(repository, storage, config, logger, operationAuditService)
  })

  it('initiates upload with backend-generated storage key', async () => {
    const session = createSession()
    storage.createUploadTarget.mockReturnValue({ storageType: 'LOCAL', storageKey: session.storageKey })
    repository.createSession.mockResolvedValue(session)

    const result = await service.initiate({
      originalFilename: '方案.pdf',
      mimeType: 'application/pdf',
      size: 4,
      extension: 'pdf',
      displayName: '方案',
      description: '测试',
    }, currentUser)

    expect(storage.createUploadTarget).toHaveBeenCalledWith({ extension: 'pdf' })
    expect(repository.createSession).toHaveBeenCalledWith(expect.objectContaining({
      uploaderId: currentUser.id,
      storageKey: session.storageKey,
      status: 'PENDING',
    }))
    expect(logger.log).toHaveBeenCalledWith(
      expect.not.stringContaining(session.storageKey),
      'FileUpload',
    )
    expect(result.uploadSessionId).toBe(session.id)
    expect(result.uploadMethod).toBe('multipart')
  })

  it('blocks same normalized filename, extension and MIME before creating a session', async () => {
    repository.findActiveMatchingFileAssets.mockResolvedValue([{
      fileAssetId: 'asset-1',
      currentFileName: '  方案．PDF  ',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 4,
      updatedAt: new Date(),
      versionCount: 2,
      packageFileCount: 1,
    }])

    await expect(service.initiate({
      originalFilename: '方案.pdf',
      mimeType: 'application/pdf',
      size: 4,
      extension: 'pdf',
    }, currentUser)).rejects.toMatchObject({
      status: HttpStatus.CONFLICT,
      code: 'FILE_ASSET_NAME_CONFLICT',
    })
    expect(repository.createSession).not.toHaveBeenCalled()
    expect(storage.createUploadTarget).not.toHaveBeenCalled()
  })

  it('records CREATE_NEW on the upload session and bypasses only the duplicate conflict', async () => {
    const session = createSession({ duplicateResolution: 'CREATE_NEW' })
    repository.findActiveMatchingFileAssets.mockResolvedValue([{
      fileAssetId: 'asset-existing',
      currentFileName: '方案.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 4,
      updatedAt: new Date(),
      versionCount: 1,
      packageFileCount: 0,
    }])
    storage.createUploadTarget.mockReturnValue({ storageType: 'LOCAL', storageKey: session.storageKey })
    repository.createSession.mockResolvedValue(session)

    await expect(service.initiate({
      originalFilename: '方案.pdf',
      mimeType: 'application/pdf',
      size: 4,
      extension: 'pdf',
      duplicateResolution: 'CREATE_NEW',
    }, currentUser)).resolves.toMatchObject({ uploadSessionId: session.id })

    expect(repository.findActiveMatchingFileAssets).not.toHaveBeenCalled()
    expect(repository.createSession).toHaveBeenCalledWith(expect.objectContaining({
      duplicateResolution: 'CREATE_NEW',
      targetFileAssetId: null,
    }))
  })

  it('allows a different filename even when extension and MIME match', async () => {
    const session = createSession({ originalFilename: '其他.pdf' })
    repository.findActiveMatchingFileAssets.mockResolvedValue([{
      fileAssetId: 'asset-1',
      currentFileName: '方案.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 4,
      updatedAt: new Date(),
      versionCount: 1,
      packageFileCount: 0,
    }])
    storage.createUploadTarget.mockReturnValue({ storageType: 'LOCAL', storageKey: session.storageKey })
    repository.createSession.mockResolvedValue(session)

    await expect(service.initiate({
      originalFilename: '其他.pdf',
      mimeType: 'application/pdf',
      size: 4,
      extension: 'pdf',
    }, currentUser)).resolves.toMatchObject({ uploadSessionId: session.id })
    expect(repository.createSession).toHaveBeenCalled()
  })

  it('initiates upload for an existing FileAsset version', async () => {
    const targetFileAssetId = '8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f'
    const session = createSession({
      targetFileAssetId,
      changeLog: '补充案例',
    })
    repository.findActiveFileAssetById.mockResolvedValue({
      id: targetFileAssetId,
      name: '方案',
      originalFilename: '方案.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 4,
      storageType: 'METADATA_ONLY',
      storageKey: 'metadata-only/plan.pdf',
      checksum: null,
      status: 'ACTIVE',
      owner: '系统管理员',
      description: null,
      isEnabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      version: 1,
    })
    storage.createUploadTarget.mockReturnValue({ storageType: 'LOCAL', storageKey: session.storageKey })
    repository.createSession.mockResolvedValue(session)

    await service.initiate({
      originalFilename: '方案-v2.pdf',
      mimeType: 'application/pdf',
      size: 4,
      extension: 'pdf',
      targetFileAssetId,
      changeLog: '补充案例',
    }, currentUser)

    expect(repository.findActiveFileAssetById).toHaveBeenCalledWith(targetFileAssetId)
    expect(repository.createSession).toHaveBeenCalledWith(expect.objectContaining({
      targetFileAssetId,
      changeLog: '补充案例',
    }))
  })

  it('rejects combining CREATE_NEW with a replacement target', async () => {
    await expect(service.initiate({
      originalFilename: '方案.pdf',
      mimeType: 'application/pdf',
      size: 4,
      extension: 'pdf',
      targetFileAssetId: '8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
      duplicateResolution: 'CREATE_NEW',
    }, currentUser)).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
      code: 'VALIDATION_ERROR',
    })
    expect(repository.createSession).not.toHaveBeenCalled()
  })

  it('rejects oversized files before creating a session', async () => {
    await expect(service.initiate({
      originalFilename: '方案.pdf',
      mimeType: 'application/pdf',
      size: 11,
      extension: 'pdf',
      duplicateResolution: 'CREATE_NEW',
    }, currentUser)).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
      code: 'FILE_TOO_LARGE',
    })

    expect(repository.createSession).not.toHaveBeenCalled()
  })

  it('rejects empty files before creating a session', async () => {
    await expect(service.initiate({
      originalFilename: '方案.pdf',
      mimeType: 'application/pdf',
      size: 0,
      extension: 'pdf',
    }, currentUser)).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
      code: 'EMPTY_FILE',
    })
  })

  it('rejects unsupported extension and MIME type', async () => {
    await expect(service.initiate({
      originalFilename: '脚本.exe',
      mimeType: 'application/pdf',
      size: 4,
      extension: 'exe',
    }, currentUser)).rejects.toMatchObject({ code: 'UNSUPPORTED_FILE_TYPE' })

    await expect(service.initiate({
      originalFilename: '方案.pdf',
      mimeType: 'application/x-msdownload',
      size: 4,
      extension: 'pdf',
      duplicateResolution: 'CREATE_NEW',
    }, currentUser)).rejects.toMatchObject({ code: 'UNSUPPORTED_FILE_TYPE' })
  })

  it('writes content and calculates server checksum', async () => {
    const session = createSession()
    repository.findSessionById.mockResolvedValue(session)
    storage.write.mockResolvedValue({ size: 4, updatedAt: new Date() })
    storage.getMetadata.mockResolvedValue({ size: 4, updatedAt: new Date() })
    repository.markUploading.mockResolvedValue(createSession({
      status: 'UPLOADING',
      actualSize: 4,
      checksum: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    }))

    const result = await service.uploadContent(session.id, {
      originalname: '方案.pdf',
      mimetype: 'application/pdf',
      size: 4,
      buffer: Buffer.from('test'),
    }, currentUser)

    expect(storage.write).toHaveBeenCalledWith(session.storageKey, Buffer.from('test'))
    expect(repository.markUploading).toHaveBeenCalledWith(session.id, {
      actualSize: 4,
      checksum: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    })
    expect(result.status).toBe('UPLOADING')
  })

  it('rejects another user session before writing content', async () => {
    repository.findSessionById.mockResolvedValue(createSession({
      uploaderId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16aff',
    }))

    await expect(service.uploadContent('session-id', {
      originalname: '方案.pdf',
      mimetype: 'application/pdf',
      size: 4,
      buffer: Buffer.from('test'),
    }, currentUser)).rejects.toMatchObject({
      status: HttpStatus.FORBIDDEN,
      code: 'FORBIDDEN',
    })

    expect(storage.write).not.toHaveBeenCalled()
  })

  it('marks expired sessions and blocks upload', async () => {
    repository.findSessionById.mockResolvedValue(createSession({
      expiresAt: new Date(Date.now() - 1000),
    }))

    await expect(service.uploadContent('session-id', {
      originalname: '方案.pdf',
      mimetype: 'application/pdf',
      size: 4,
      buffer: Buffer.from('test'),
    }, currentUser)).rejects.toMatchObject({
      code: 'UPLOAD_SESSION_EXPIRED',
    })

    expect(repository.markExpired).toHaveBeenCalled()
    expect(storage.write).not.toHaveBeenCalled()
  })

  it('rejects FAILED and EXPIRED session completion', async () => {
    repository.findSessionById.mockResolvedValueOnce(createSession({ status: 'FAILED' }))
    await expect(service.complete('session-id', currentUser)).rejects.toMatchObject({ code: 'CONFLICT' })

    repository.findSessionById.mockResolvedValueOnce(createSession({ status: 'EXPIRED' }))
    await expect(service.complete('session-id', currentUser)).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('does not delete stored object when complete is already being claimed', async () => {
    const session = createSession({
      status: 'UPLOADING',
      actualSize: 4,
      checksum: 'checksum',
    })
    repository.findSessionById.mockResolvedValue(session)
    storage.exists.mockResolvedValue(true)
    storage.getMetadata.mockResolvedValue({ size: 4, updatedAt: new Date() })
    repository.completeSession.mockRejectedValue(new Error('UPLOAD_SESSION_BUSY'))

    await expect(service.complete(session.id, currentUser)).rejects.toMatchObject({
      code: 'CONFLICT',
    })

    expect(storage.delete).not.toHaveBeenCalled()
    expect(repository.markFailed).not.toHaveBeenCalled()
  })

  it('completes CREATE_NEW once and writes a safe duplicate override audit', async () => {
    const session = createSession({
      duplicateResolution: 'CREATE_NEW',
      status: 'UPLOADING',
      actualSize: 4,
      checksum: 'checksum',
    })
    repository.findSessionById.mockResolvedValue(session)
    repository.findActiveMatchingFileAssets.mockResolvedValue([{
      fileAssetId: 'asset-existing',
      currentFileName: '方案.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 4,
      updatedAt: new Date(),
      versionCount: 1,
      packageFileCount: 0,
    }, {
      fileAssetId: '8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
      currentFileName: '方案.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 4,
      updatedAt: new Date(),
      versionCount: 1,
      packageFileCount: 0,
    }])
    storage.exists.mockResolvedValue(true)
    storage.getMetadata.mockResolvedValue({ size: 4, updatedAt: new Date() })
    repository.completeSession.mockResolvedValue({
      uploadSession: createSession({
        ...session,
        status: 'COMPLETED',
        fileAssetId: '8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
        fileVersionId: '9dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
      }),
      fileAsset: {
        id: '8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
        name: '方案',
        originalFilename: '方案.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: 4,
        storageType: 'LOCAL',
        storageKey: session.storageKey,
        checksum: 'checksum',
        status: 'ACTIVE',
        owner: '系统管理员',
        description: '上传测试',
        isEnabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        version: 1,
      },
      fileVersion: {
        id: '9dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
        fileAssetId: '8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
        versionNumber: 1,
        originalFilename: '方案.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: BigInt(4),
        storageType: 'LOCAL',
        storageKey: session.storageKey,
        checksum: 'checksum',
        changeLog: 'Initial upload',
        isCurrent: true,
        createdBy: 'dev-system-admin',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        version: 1,
      },
    })

    const result = await service.complete(session.id, currentUser)

    expect(repository.completeSession).toHaveBeenCalledWith(session.id, expect.objectContaining({
      createdBy: currentUser.username,
    }))
    expect(logger.log).toHaveBeenCalledWith(
      expect.not.stringContaining(session.storageKey),
      'FileUpload',
    )
    expect(result.fileAsset.id).toBe('8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f')
    expect(result.fileVersion.versionNumber).toBe(1)
    expect(operationAuditService.recordSuccess).toHaveBeenCalledWith(expect.objectContaining({
      action: 'file-upload:duplicate-conflict-override',
      resourceId: result.fileAsset.id,
      metadata: expect.objectContaining({
        fileVersionId: result.fileVersion.id,
        conflictCandidateCount: 1,
        resolution: 'CREATE_NEW',
      }),
    }))
  })

  it('completes an upload session as a new version of an existing FileAsset', async () => {
    const targetFileAssetId = '8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f'
    const session = createSession({
      targetFileAssetId,
      originalFilename: '方案-v2.pdf',
      displayName: '方案',
      changeLog: '补充案例',
      status: 'UPLOADING',
      actualSize: 4,
      checksum: 'checksum-v2',
      storageKey: 'uploads/2026/07/20/file-v2.pdf',
    })
    repository.findSessionById.mockResolvedValue(session)
    storage.exists.mockResolvedValue(true)
    storage.getMetadata.mockResolvedValue({ size: 4, updatedAt: new Date() })
    repository.completeSession.mockResolvedValue({
      uploadSession: createSession({
        ...session,
        status: 'COMPLETED',
        fileAssetId: targetFileAssetId,
        fileVersionId: '9dbdc1d2-8ef8-4e49-8e4d-e87805e16a20',
      }),
      fileAsset: {
        id: targetFileAssetId,
        name: '方案',
        originalFilename: '方案-v2.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: 4,
        storageType: 'LOCAL',
        storageKey: session.storageKey,
        checksum: 'checksum-v2',
        status: 'ACTIVE',
        owner: '系统管理员',
        description: '上传测试',
        isEnabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        version: 2,
      },
      fileVersion: {
        id: '9dbdc1d2-8ef8-4e49-8e4d-e87805e16a20',
        fileAssetId: targetFileAssetId,
        versionNumber: 2,
        originalFilename: '方案-v2.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: BigInt(4),
        storageType: 'LOCAL',
        storageKey: session.storageKey,
        checksum: 'checksum-v2',
        changeLog: '补充案例',
        isCurrent: true,
        createdBy: 'dev-system-admin',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        version: 1,
      },
    })

    const result = await service.complete(session.id, currentUser)

    expect(repository.completeSession).toHaveBeenCalledWith(session.id, expect.objectContaining({
      name: '方案',
      createdBy: currentUser.username,
    }))
    expect(result.fileAsset.id).toBe(targetFileAssetId)
    expect(result.fileVersion.fileAssetId).toBe(targetFileAssetId)
    expect(result.fileVersion.versionNumber).toBe(2)
    expect(result.fileAsset.checksum).toBe('checksum-v2')
  })

  it('does not expose storageKey in upload transaction failure log message', async () => {
    const session = createSession({
      status: 'UPLOADING',
      actualSize: 4,
      checksum: 'checksum',
      storageKey: 'uploads/private/file.pdf',
    })
    repository.findSessionById.mockResolvedValue(session)
    storage.exists.mockResolvedValue(true)
    storage.getMetadata.mockResolvedValue({ size: 4, updatedAt: new Date() })
    repository.completeSession.mockRejectedValue(new Error('database unavailable'))

    await expect(service.complete(session.id, currentUser)).rejects.toMatchObject({
      code: 'UPLOAD_TRANSACTION_FAILED',
    })

    expect(logger.error).toHaveBeenCalledWith(
      expect.not.stringContaining(session.storageKey),
      expect.not.stringContaining(session.storageKey),
      'FileUpload',
    )
    expect(storage.delete).toHaveBeenCalledWith(session.storageKey)
    expect(repository.markFailed).toHaveBeenCalledWith(session.id, 'Upload transaction failed')
  })

  it('returns existing FileAsset and FileVersion for repeated complete', async () => {
    const session = createSession({
      status: 'COMPLETED',
      fileAssetId: '8dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
      fileVersionId: '9dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
    })
    repository.findSessionById.mockResolvedValue(session)
    repository.completeSession.mockResolvedValue({
      uploadSession: session,
      fileAsset: {
        id: session.fileAssetId ?? '',
        name: '方案',
        originalFilename: '方案.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: 4,
        storageType: 'LOCAL',
        storageKey: session.storageKey,
        checksum: 'checksum',
        status: 'ACTIVE',
        owner: '系统管理员',
        description: '上传测试',
        isEnabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        version: 1,
      },
      fileVersion: {
        id: session.fileVersionId ?? '',
        fileAssetId: session.fileAssetId ?? '',
        versionNumber: 1,
        originalFilename: '方案.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: BigInt(4),
        storageType: 'LOCAL',
        storageKey: session.storageKey,
        checksum: 'checksum',
        changeLog: 'Initial upload',
        isCurrent: true,
        createdBy: 'dev-system-admin',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        version: 1,
      },
    })

    const result = await service.complete(session.id, currentUser)

    expect(storage.exists).not.toHaveBeenCalled()
    expect(result.fileAsset.id).toBe(session.fileAssetId)
    expect(result.fileVersion.id).toBe(session.fileVersionId)
  })

  it('cleans expired sessions without touching completed sessions', async () => {
    const expiredPending = createSession({ id: '7dbdc1d2-8ef8-4e49-8e4d-e87805e16a10' })
    const expiredFailed = createSession({
      id: '7dbdc1d2-8ef8-4e49-8e4d-e87805e16a11',
      status: 'FAILED',
    })
    repository.findExpiredIncompleteSessions.mockResolvedValue([expiredPending, expiredFailed])
    storage.exists.mockResolvedValueOnce(true).mockResolvedValueOnce(false)

    const result = await service.cleanupExpiredSessions(new Date(), 50)

    expect(result).toEqual({
      scanned: 2,
      expired: 2,
      deleted: 1,
      failed: 0,
    })
    expect(storage.delete).toHaveBeenCalledWith(expiredPending.storageKey)
    expect(repository.markExpired).toHaveBeenCalledTimes(2)
  })

  it('keeps cleanup going when one expired object delete fails', async () => {
    repository.findExpiredIncompleteSessions.mockResolvedValue([
      createSession({ id: '7dbdc1d2-8ef8-4e49-8e4d-e87805e16a10' }),
      createSession({ id: '7dbdc1d2-8ef8-4e49-8e4d-e87805e16a11' }),
    ])
    storage.exists.mockResolvedValue(true)
    storage.delete.mockRejectedValueOnce(new Error('delete failed')).mockResolvedValueOnce(undefined)

    const result = await service.cleanupExpiredSessions(new Date(), 50)

    expect(result.failed).toBe(1)
    expect(result.expired).toBe(1)
    expect(repository.markExpired).toHaveBeenCalledTimes(1)
  })
})
