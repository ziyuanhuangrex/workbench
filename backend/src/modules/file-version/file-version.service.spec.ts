import { HttpStatus } from '@nestjs/common'
import { FileAsset, FileVersion } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { DatabaseService } from '../../infrastructure/database/database.service'
import { FileVersionRepository } from './file-version.repository'
import { FileVersionService } from './file-version.service'

const fileAssetId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const fileVersionId = '30e75d33-6247-4cb6-8f8a-39df019ac435'
const transactionClient = { tx: true } as never

function createFileAsset(overrides: Partial<FileAsset> = {}): FileAsset {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: fileAssetId,
    name: '千帆方案介绍',
    originalFilename: '千帆方案介绍.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: 1024,
    storageType: 'mock',
    storageKey: 'mock/file-asset.pdf',
    checksum: null,
    status: 'ACTIVE',
    owner: '解决方案组',
    description: null,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createFileVersion(overrides: Partial<FileVersion> = {}): FileVersion {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: fileVersionId,
    fileAssetId,
    versionNumber: 1,
    originalFilename: '千帆方案介绍-v1.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: 9007199254740993n,
    storageType: 'mock',
    storageKey: 'mock/file-version-v1.pdf',
    checksum: 'checksum-v1',
    changeLog: '初始版本',
    isCurrent: false,
    createdBy: '解决方案组',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

describe('FileVersionService', () => {
  let repository: jest.Mocked<FileVersionRepository>
  let databaseService: jest.Mocked<DatabaseService>
  let service: FileVersionService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findActiveFileAssetById: jest.fn(),
      findActiveByAssetAndVersionNumber: jest.fn(),
      findByStorageKey: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
      clearCurrentByFileAssetId: jest.fn(),
      setCurrentWithVersion: jest.fn(),
    } as unknown as jest.Mocked<FileVersionRepository>

    databaseService = {
      runInTransaction: jest.fn(async (operation: (client: never) => Promise<unknown>) => operation(transactionClient)),
    } as unknown as jest.Mocked<DatabaseService>

    service = new FileVersionService(repository, databaseService, {
      log: jest.fn(),
    } as never)
  })

  it('creates a non-current file version successfully', async () => {
    const fileVersion = createFileVersion()
    repository.findActiveFileAssetById.mockResolvedValue(createFileAsset())
    repository.findActiveByAssetAndVersionNumber.mockResolvedValue(null)
    repository.findByStorageKey.mockResolvedValue(null)
    repository.create.mockResolvedValue(fileVersion)

    const result = await service.create({
      fileAssetId,
      versionNumber: 1,
      originalFilename: '千帆方案介绍-v1.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: '9007199254740993',
      storageType: 'mock',
      storageKey: 'mock/file-version-v1.pdf',
      checksum: 'checksum-v1',
      changeLog: '初始版本',
      isCurrent: false,
      createdBy: '解决方案组',
    })

    expect(result.size).toBe('9007199254740993')
    expect(repository.clearCurrentByFileAssetId).not.toHaveBeenCalled()
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        versionNumber: 1,
        size: 9007199254740993n,
        isCurrent: false,
      }),
      transactionClient,
    )
  })

  it('clears other current versions when creating a current version', async () => {
    const fileVersion = createFileVersion({ isCurrent: true })
    repository.findActiveFileAssetById.mockResolvedValue(createFileAsset())
    repository.findActiveByAssetAndVersionNumber.mockResolvedValue(null)
    repository.findByStorageKey.mockResolvedValue(null)
    repository.create.mockResolvedValue(fileVersion)

    await service.create({
      fileAssetId,
      versionNumber: 1,
      originalFilename: '千帆方案介绍-v1.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: '1024',
      storageType: 'mock',
      storageKey: 'mock/file-version-v1.pdf',
      isCurrent: true,
      createdBy: '解决方案组',
    })

    expect(repository.clearCurrentByFileAssetId).toHaveBeenCalledWith(fileAssetId, transactionClient)
  })

  it('returns not found when file asset does not exist', async () => {
    repository.findActiveFileAssetById.mockResolvedValue(null)

    await expect(
      service.create({
        fileAssetId,
        versionNumber: 1,
        originalFilename: '千帆方案介绍-v1.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1024',
        storageType: 'mock',
        storageKey: 'mock/file-version-v1.pdf',
        createdBy: '解决方案组',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'File asset not found',
    })
  })

  it('returns conflict when version number already exists', async () => {
    repository.findActiveFileAssetById.mockResolvedValue(createFileAsset())
    repository.findActiveByAssetAndVersionNumber.mockResolvedValue(createFileVersion())

    await expect(
      service.create({
        fileAssetId,
        versionNumber: 1,
        originalFilename: '千帆方案介绍-v1.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1024',
        storageType: 'mock',
        storageKey: 'mock/file-version-v1.pdf',
        createdBy: '解决方案组',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'File version number already exists',
    })
  })

  it('returns conflict when storage key already exists', async () => {
    repository.findActiveFileAssetById.mockResolvedValue(createFileAsset())
    repository.findActiveByAssetAndVersionNumber.mockResolvedValue(null)
    repository.findByStorageKey.mockResolvedValue(createFileVersion())

    await expect(
      service.create({
        fileAssetId,
        versionNumber: 1,
        originalFilename: '千帆方案介绍-v1.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1024',
        storageType: 'mock',
        storageKey: 'mock/file-version-v1.pdf',
        createdBy: '解决方案组',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'File version storage key already exists',
    })
  })

  it('lists file versions with pagination, filters and sorting', async () => {
    const fileVersion = createFileVersion()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([fileVersion])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      fileAssetId,
      isCurrent: true,
      keyword: '方案',
      sortBy: 'versionNumber',
      sortOrder: 'desc',
    })

    expect(result.items[0].size).toBe('9007199254740993')
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        fileAssetId,
        isCurrent: true,
        OR: [
          {
            originalFilename: {
              contains: '方案',
              mode: 'insensitive',
            },
          },
          {
            storageKey: {
              contains: '方案',
              mode: 'insensitive',
            },
          },
          {
            changeLog: {
              contains: '方案',
              mode: 'insensitive',
            },
          },
        ],
      },
      orderBy: {
        versionNumber: 'desc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('returns not found when file version detail does not exist', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.findById(fileVersionId)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'File version not found',
    })
  })

  it('updates metadata and returns incremented version', async () => {
    const current = createFileVersion()
    const updated = createFileVersion({
      changeLog: '补充说明',
      version: 2,
    })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(fileVersionId, {
      changeLog: '补充说明',
      size: '2048',
      version: 1,
    })

    expect(result.version).toBe(2)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(fileVersionId, 1, {
      originalFilename: undefined,
      extension: undefined,
      mimeType: undefined,
      size: 2048n,
      storageType: undefined,
      storageKey: undefined,
      checksum: undefined,
      changeLog: '补充说明',
    })
  })

  it('returns not found when updating a missing file version', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(
      service.update(fileVersionId, {
        changeLog: '补充说明',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'File version not found',
    })
  })

  it('returns version conflict when update optimistic lock fails', async () => {
    const current = createFileVersion()
    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(fileVersionId, {
        changeLog: '补充说明',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'File version version conflict',
    })
  })

  it('does not expose isCurrent as normal update metadata', async () => {
    const current = createFileVersion({ isCurrent: false })
    const updated = createFileVersion({ isCurrent: false, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    await service.update(fileVersionId, {
      changeLog: '只更新说明',
      version: 1,
    })

    expect(repository.updateWithVersion).toHaveBeenCalledWith(fileVersionId, 1, expect.not.objectContaining({ isCurrent: true }))
  })

  it('sets current version successfully and clears other current versions', async () => {
    const current = createFileVersion({ isCurrent: false })
    const updated = createFileVersion({ isCurrent: true, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.clearCurrentByFileAssetId.mockResolvedValue(1)
    repository.setCurrentWithVersion.mockResolvedValue(1)

    const result = await service.setCurrent(fileVersionId, 1)

    expect(result.isCurrent).toBe(true)
    expect(repository.clearCurrentByFileAssetId).toHaveBeenCalledWith(fileAssetId, transactionClient)
    expect(repository.setCurrentWithVersion).toHaveBeenCalledWith(fileVersionId, 1, transactionClient)
  })

  it('keeps setting current idempotent when target is already current', async () => {
    const current = createFileVersion({ isCurrent: true })
    repository.findActiveById.mockResolvedValue(current)

    const result = await service.setCurrent(fileVersionId, 1)

    expect(result.version).toBe(1)
    expect(repository.clearCurrentByFileAssetId).not.toHaveBeenCalled()
    expect(repository.setCurrentWithVersion).not.toHaveBeenCalled()
  })

  it('clears only versions from the same file asset when setting current', async () => {
    const current = createFileVersion({ isCurrent: false })
    const updated = createFileVersion({ isCurrent: true, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.setCurrentWithVersion.mockResolvedValue(1)

    await service.setCurrent(fileVersionId, 1)

    expect(repository.clearCurrentByFileAssetId).toHaveBeenCalledWith(current.fileAssetId, transactionClient)
  })

  it('soft deletes a non-current file version', async () => {
    const fileVersion = createFileVersion({ isCurrent: false })
    repository.findActiveById.mockResolvedValue(fileVersion)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(fileVersionId, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(fileVersionId, 1)
  })

  it('does not automatically choose a new current version after deleting current', async () => {
    const fileVersion = createFileVersion({ isCurrent: true })
    repository.findActiveById.mockResolvedValue(fileVersion)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await service.delete(fileVersionId, 1)

    expect(repository.clearCurrentByFileAssetId).not.toHaveBeenCalled()
    expect(repository.setCurrentWithVersion).not.toHaveBeenCalled()
  })

  it('returns not found when deleting a missing file version', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.delete(fileVersionId, 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'File version not found',
    })
  })

  it('returns version conflict when delete optimistic lock fails', async () => {
    const fileVersion = createFileVersion()
    repository.findActiveById.mockResolvedValue(fileVersion)
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(fileVersionId, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'File version version conflict',
    })
  })

  it('serializes BigInt size to string for detail responses', async () => {
    repository.findActiveById.mockResolvedValue(createFileVersion({ size: 9007199254740995n }))

    const result = await service.findById(fileVersionId)

    expect(result.size).toBe('9007199254740995')
  })

  it('excludes deleted records by default in list query', async () => {
    repository.count.mockResolvedValue(0)
    repository.findMany.mockResolvedValue([])

    await service.list({
      page: 1,
      pageSize: 20,
      sortBy: 'versionNumber',
      sortOrder: 'desc',
    })

    expect(repository.count).toHaveBeenCalledWith({
      deletedAt: null,
    })
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveById.mockResolvedValue(null)

    try {
      await service.findById(fileVersionId)
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
