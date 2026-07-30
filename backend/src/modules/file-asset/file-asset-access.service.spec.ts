import { HttpStatus } from '@nestjs/common'
import { Readable } from 'node:stream'
import { ERROR_CODES } from '../../common/constants/error-codes'
import type { CurrentUser } from '../auth/interfaces/current-user.interface'
import { FileAssetAccessRepository } from './file-asset-access.repository'
import { FileAssetAccessService } from './file-asset-access.service'
import { OfficePreviewError } from './office-preview/office-preview.types'

const currentUser: CurrentUser = {
  id: '11111111-1111-4111-8111-111111111111',
  externalId: null,
  username: 'dev-system-admin',
  displayName: 'Dev Admin',
  departmentId: null,
  userType: 'INTERNAL',
  status: 'ACTIVE',
  isSystem: false,
  permissionCodes: [],
  authenticationSource: 'DEVELOPMENT',
}

describe('FileAssetAccessService', () => {
  let repository: jest.Mocked<FileAssetAccessRepository>
  let storage: {
    exists: jest.Mock
    getMetadata: jest.Mock
    openReadStream: jest.Mock
  }
  let service: FileAssetAccessService
  let officePreview: {
    convert: jest.Mock
    openReadStream: jest.Mock
  }

  beforeEach(() => {
    repository = {
      findActiveAssetWithCurrentVersions: jest.fn(),
      findActiveAssetWithVersion: jest.fn(),
      createAccessLog: jest.fn(),
    } as unknown as jest.Mocked<FileAssetAccessRepository>
    storage = {
      exists: jest.fn().mockResolvedValue(true),
      getMetadata: jest.fn().mockResolvedValue({ size: 10, updatedAt: new Date() }),
      openReadStream: jest.fn().mockResolvedValue(Readable.from(['0123456789'])),
    }
    officePreview = {
      convert: jest.fn().mockResolvedValue({ cacheKey: 'cache-1', cacheHit: false, size: 14, path: '/safe/cache.pdf' }),
      openReadStream: jest.fn().mockResolvedValue(Readable.from(['%PDF-1.7 test'])),
    }
    service = new FileAssetAccessService(repository, storage as never, officePreview as never, {
      error: jest.fn(),
      log: jest.fn(),
      warn: jest.fn(),
    } as never)
  })

  it('prepares attachment stream from current file version and writes access log', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions())

    const descriptor = await service.prepareDownload('asset-1', currentUser, 'request-1')

    expect(descriptor.headers['Content-Disposition']).toContain('attachment')
    expect(descriptor.headers['Content-Length']).toBe(10)
    expect(storage.openReadStream).toHaveBeenCalledWith('uploads/demo.pdf')
    expect(repository.createAccessLog).toHaveBeenCalledWith(expect.objectContaining({
      userId: currentUser.id,
      action: 'DOWNLOAD',
      requestId: 'request-1',
      success: true,
    }))
  })

  it('rejects unsupported preview MIME types without invoking the Office converter', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions({
      mimeType: 'application/octet-stream',
      extension: 'bin',
    }))

    await expect(service.preparePreview('asset-1', currentUser)).rejects.toMatchObject({
      code: ERROR_CODES.UNSUPPORTED_PREVIEW_TYPE,
      status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    })
    expect(officePreview.convert).not.toHaveBeenCalled()
  })

  it.each([
    ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ])('converts current %s preview to inline PDF and records PREVIEW', async (extension, mimeType) => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions({ extension, mimeType }))

    const descriptor = await service.preparePreview('asset-1', currentUser, 'request-preview')

    expect(officePreview.convert).toHaveBeenCalledWith(expect.objectContaining({
      fileVersionId: 'version-1', extension, mimeType,
    }))
    expect(descriptor.headers['Content-Type']).toBe('application/pdf')
    expect(descriptor.headers['Content-Disposition']).toContain('inline')
    expect(descriptor.headers['Content-Disposition']).toContain('.pdf')
    expect(repository.createAccessLog).toHaveBeenCalledWith(expect.objectContaining({
      action: 'PREVIEW', fileVersion: { connect: { id: 'version-1' } }, success: true,
    }))
  })

  it('uses the explicitly requested historical FileVersion and never resolves the current version', async () => {
    const historical = createFileAssetWithVersions({
      extension: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    historical.versions[0].isCurrent = false
    repository.findActiveAssetWithVersion.mockResolvedValue(historical)

    await service.prepareVersionPreview('asset-1', 'version-1', currentUser)

    expect(repository.findActiveAssetWithVersion).toHaveBeenCalledTimes(2)
    expect(repository.findActiveAssetWithCurrentVersions).not.toHaveBeenCalled()
    expect(officePreview.convert).toHaveBeenCalledWith(expect.objectContaining({ fileVersionId: 'version-1' }))
  })

  it('does not convert PDF previews or Office downloads', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions())
    const preview = await service.preparePreview('asset-1', currentUser)
    expect(preview.headers['Content-Type']).toBe('application/pdf')
    expect(storage.openReadStream).toHaveBeenCalledWith('uploads/demo.pdf')
    expect(officePreview.convert).not.toHaveBeenCalled()

    jest.clearAllMocks()
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions({
      extension: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }))
    const download = await service.prepareDownload('asset-1', currentUser)
    expect(download.headers['Content-Type']).toContain('wordprocessingml.document')
    expect(storage.openReadStream).toHaveBeenCalledWith('uploads/demo.docx')
    expect(officePreview.convert).not.toHaveBeenCalled()
  })

  it('maps converter failures safely and records a failed PREVIEW attempt', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions({
      extension: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }))
    officePreview.convert.mockRejectedValue(new OfficePreviewError('TIMEOUT'))

    await expect(service.preparePreview('asset-1', currentUser)).rejects.toMatchObject({
      code: ERROR_CODES.OFFICE_PREVIEW_TIMEOUT,
      status: HttpStatus.GATEWAY_TIMEOUT,
    })
    expect(repository.createAccessLog).toHaveBeenCalledWith(expect.objectContaining({
      action: 'PREVIEW', success: false, failureCode: ERROR_CODES.OFFICE_PREVIEW_TIMEOUT,
    }))
  })

  it('rejects a current version switch after conversion and does not return the stale PDF', async () => {
    const original = createFileAssetWithVersions({
      extension: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    const replacement = createFileAssetWithVersions({
      extension: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    replacement.versions[0].id = 'version-2'
    repository.findActiveAssetWithCurrentVersions
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(replacement)

    await expect(service.preparePreview('asset-1', currentUser)).rejects.toMatchObject({
      code: ERROR_CODES.OFFICE_PREVIEW_SOURCE_CHANGED,
      status: HttpStatus.CONFLICT,
    })
    expect(officePreview.openReadStream).not.toHaveBeenCalled()
  })

  it('rejects a soft-deleted asset before conversion', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(null)

    await expect(service.preparePreview('deleted-asset', currentUser)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      status: HttpStatus.NOT_FOUND,
    })
    expect(officePreview.convert).not.toHaveBeenCalled()
    expect(repository.createAccessLog).not.toHaveBeenCalled()
  })

  it('records every cached preview as a distinct PREVIEW access', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions({
      extension: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }))
    officePreview.convert.mockResolvedValue({ cacheKey: 'cache-1', cacheHit: true, size: 14, path: '/safe/cache.pdf' })

    await service.preparePreview('asset-1', currentUser, 'request-1')
    await service.preparePreview('asset-1', currentUser, 'request-2')

    expect(officePreview.convert).toHaveBeenCalledTimes(2)
    expect(repository.createAccessLog).toHaveBeenCalledTimes(2)
    expect(repository.createAccessLog).toHaveBeenNthCalledWith(2, expect.objectContaining({
      action: 'PREVIEW', requestId: 'request-2', success: true,
    }))
  })

  it('rejects metadata-only assets without pretending to download', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions({
      assetStorageType: 'METADATA_ONLY',
    }))

    await expect(service.prepareDownload('asset-1', currentUser)).rejects.toMatchObject({
      code: ERROR_CODES.FILE_CONTENT_NOT_AVAILABLE,
    })
    expect(storage.openReadStream).not.toHaveBeenCalled()
  })

  it('rejects multiple current file versions', async () => {
    const record = createFileAssetWithVersions()
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue({
      ...record,
      versions: [record.versions[0], { ...record.versions[0], id: 'version-2' }],
    })

    await expect(service.prepareDownload('asset-1', currentUser)).rejects.toMatchObject({
      code: ERROR_CODES.FILE_VERSION_CONSISTENCY_ERROR,
    })
  })

  it('rejects stored object size mismatch', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions())
    storage.getMetadata.mockResolvedValue({ size: 9, updatedAt: new Date() })

    await expect(service.prepareDownload('asset-1', currentUser)).rejects.toMatchObject({
      code: ERROR_CODES.FILE_STORAGE_SIZE_MISMATCH,
    })
  })
})

function createFileAssetWithVersions(overrides: {
  mimeType?: string
  extension?: string
  assetStorageType?: string
} = {}) {
  const now = new Date()

  return {
    id: 'asset-1',
    name: '演示文件',
    originalFilename: '演示文件.pdf',
    extension: overrides.extension ?? 'pdf',
    mimeType: overrides.mimeType ?? 'application/pdf',
    size: 10,
    storageType: overrides.assetStorageType ?? 'LOCAL',
    storageKey: `uploads/demo.${overrides.extension ?? 'pdf'}`,
    checksum: null,
    status: 'ACTIVE',
    owner: 'Owner',
    description: null,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    versions: [
      {
        id: 'version-1',
        fileAssetId: 'asset-1',
        versionNumber: 1,
        originalFilename: '演示文件.pdf',
        extension: overrides.extension ?? 'pdf',
        mimeType: overrides.mimeType ?? 'application/pdf',
        size: BigInt(10),
        storageType: 'LOCAL',
        storageKey: `uploads/demo.${overrides.extension ?? 'pdf'}`,
        checksum: null,
        changeLog: null,
        isCurrent: true,
        createdBy: 'dev-system-admin',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        version: 1,
      },
    ],
  }
}
