import { HttpStatus } from '@nestjs/common'
import { Readable } from 'node:stream'
import { ERROR_CODES } from '../../common/constants/error-codes'
import type { CurrentUser } from '../auth/interfaces/current-user.interface'
import { FileAssetAccessRepository } from './file-asset-access.repository'
import { FileAssetAccessService } from './file-asset-access.service'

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

  beforeEach(() => {
    repository = {
      findActiveAssetWithCurrentVersions: jest.fn(),
      createAccessLog: jest.fn(),
    } as unknown as jest.Mocked<FileAssetAccessRepository>
    storage = {
      exists: jest.fn().mockResolvedValue(true),
      getMetadata: jest.fn().mockResolvedValue({ size: 10, updatedAt: new Date() }),
      openReadStream: jest.fn().mockResolvedValue(Readable.from(['0123456789'])),
    }
    service = new FileAssetAccessService(repository, storage as never, {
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

  it('allows preview only for whitelisted MIME types', async () => {
    repository.findActiveAssetWithCurrentVersions.mockResolvedValue(createFileAssetWithVersions({
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }))

    await expect(service.preparePreview('asset-1', currentUser)).rejects.toMatchObject({
      code: ERROR_CODES.UNSUPPORTED_PREVIEW_TYPE,
      status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    })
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
  assetStorageType?: string
} = {}) {
  const now = new Date()

  return {
    id: 'asset-1',
    name: '演示文件',
    originalFilename: '演示文件.pdf',
    extension: 'pdf',
    mimeType: overrides.mimeType ?? 'application/pdf',
    size: 10,
    storageType: overrides.assetStorageType ?? 'LOCAL',
    storageKey: 'uploads/demo.pdf',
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
        extension: 'pdf',
        mimeType: overrides.mimeType ?? 'application/pdf',
        size: BigInt(10),
        storageType: 'LOCAL',
        storageKey: 'uploads/demo.pdf',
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
