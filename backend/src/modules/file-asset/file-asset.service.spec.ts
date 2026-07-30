import { HttpStatus } from '@nestjs/common'
import { FileAsset } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { FileAssetRepository } from './file-asset.repository'
import { FileAssetService } from './file-asset.service'

function createFileAsset(overrides: Partial<FileAsset> = {}): FileAsset {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
    name: '千帆方案介绍',
    originalFilename: '千帆方案介绍.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: 1024,
    storageType: 'mock',
    storageKey: 'mock/qianfan-solution.pdf',
    checksum: 'checksum-001',
    status: 'ACTIVE',
    owner: '解决方案组',
    description: '千帆方案文件元数据',
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

describe('FileAssetService', () => {
  let repository: jest.Mocked<FileAssetRepository>
  let service: FileAssetService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByStorageKey: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
      countActivePackageFiles: jest.fn().mockResolvedValue(0),
    } as unknown as jest.Mocked<FileAssetRepository>

    service = new FileAssetService(repository, {
      log: jest.fn(),
    } as never)
  })

  it('lists file assets with filters, keyword search and pagination metadata', async () => {
    const fileAsset = createFileAsset()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([fileAsset])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      keyword: '千帆',
      status: 'ACTIVE',
      isEnabled: true,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    })

    expect(result.items).toEqual([fileAsset])
    expect(result.pagination.total).toBe(1)
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        isEnabled: true,
        OR: [
          {
            name: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
          {
            originalFilename: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
          {
            description: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
          {
            storageKey: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
        ],
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('creates a file asset after validating unique storage key', async () => {
    const fileAsset = createFileAsset()
    repository.findByStorageKey.mockResolvedValue(null)
    repository.create.mockResolvedValue(fileAsset)

    const result = await service.create({
      name: '千帆方案介绍',
      originalFilename: '千帆方案介绍.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 1024,
      storageType: 'mock',
      storageKey: 'mock/qianfan-solution.pdf',
      checksum: 'checksum-001',
      status: 'ACTIVE',
      owner: '解决方案组',
      description: '千帆方案文件元数据',
      isEnabled: true,
    })

    expect(result).toEqual(fileAsset)
    expect(repository.create).toHaveBeenCalledWith({
      name: '千帆方案介绍',
      originalFilename: '千帆方案介绍.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 1024,
      storageType: 'mock',
      storageKey: 'mock/qianfan-solution.pdf',
      checksum: 'checksum-001',
      status: 'ACTIVE',
      owner: '解决方案组',
      description: '千帆方案文件元数据',
      isEnabled: true,
    })
  })

  it('rejects duplicate storage key', async () => {
    repository.findByStorageKey.mockResolvedValue(createFileAsset())

    await expect(
      service.create({
        name: '千帆方案介绍',
        originalFilename: '千帆方案介绍.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: 1024,
        storageType: 'mock',
        storageKey: 'mock/qianfan-solution.pdf',
        status: 'ACTIVE',
        owner: '解决方案组',
        isEnabled: true,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'File asset storage key already exists',
    })
  })

  it('updates a file asset with optimistic lock', async () => {
    const current = createFileAsset()
    const updated = createFileAsset({
      status: 'ARCHIVED',
      version: 2,
    })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      status: 'ARCHIVED',
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      name: undefined,
      originalFilename: undefined,
      extension: undefined,
      mimeType: undefined,
      size: undefined,
      storageType: undefined,
      storageKey: undefined,
      checksum: undefined,
      status: 'ARCHIVED',
      owner: undefined,
      description: undefined,
      isEnabled: undefined,
    })
  })

  it('returns version conflict when optimistic lock update fails but file asset still exists', async () => {
    const current = createFileAsset()
    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        status: 'ARCHIVED',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'File asset version conflict',
    })
  })

  it('returns not found when optimistic lock update fails and file asset no longer exists', async () => {
    const current = createFileAsset()
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(null)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        status: 'ARCHIVED',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'File asset not found',
    })
  })

  it('soft deletes an existing file asset', async () => {
    const fileAsset = createFileAsset()
    repository.findActiveById.mockResolvedValue(fileAsset)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(fileAsset.id, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(fileAsset.id, 1)
  })

  it('rejects deletion when an active package relation exists', async () => {
    const fileAsset = createFileAsset()
    repository.findActiveById.mockResolvedValue(fileAsset)
    repository.countActivePackageFiles.mockResolvedValue(2)

    await expect(service.delete(fileAsset.id, 1)).rejects.toMatchObject({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.FILE_ASSET_IN_USE,
      details: [{ linkedPackageCount: 2 }],
    })
    expect(repository.softDeleteWithVersion).not.toHaveBeenCalled()
  })

  it('rechecks active package relations when an atomic delete loses a race', async () => {
    const fileAsset = createFileAsset()
    repository.findActiveById.mockResolvedValue(fileAsset)
    repository.countActivePackageFiles.mockResolvedValueOnce(0).mockResolvedValueOnce(1)
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(fileAsset.id, 1)).rejects.toMatchObject({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.FILE_ASSET_IN_USE,
    })
  })

  it('returns not found when deleting a missing file asset', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.delete('6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e', 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'File asset not found',
    })
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveById.mockResolvedValue(null)

    try {
      await service.findById('6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e')
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
