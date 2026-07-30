import { HttpStatus } from '@nestjs/common'
import { FileAsset, KnowledgePackage, PackageFile } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { PackageFileRepository } from './package-file.repository'
import { PackageFileService } from './package-file.service'

const knowledgePackageId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const fileAssetId = '30e75d33-6247-4cb6-8f8a-39df019ac435'
const packageFileId = 'c0feb827-9963-45d1-8844-169517b7bc2a'

function createPackageFile(overrides: Partial<PackageFile> = {}): PackageFile {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: packageFileId,
    knowledgePackageId,
    fileAssetId,
    displayName: '千帆方案介绍',
    sortOrder: 10,
    isRequired: true,
    note: '售前必备材料',
    tags: ['方案', '售前'],
    tagSearchText: '方案 售前',
    createdBy: '解决方案组',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createKnowledgePackage(): KnowledgePackage {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: knowledgePackageId,
    code: 'qianfan-package',
    name: '千帆知识包',
    description: null,
    owner: '解决方案组',
    status: 'ACTIVE',
    sortOrder: 0,
    isEnabled: true,
    businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
    businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
    productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
    materialTypeId: '63e31765-e56d-4984-a3b6-5fcf2a5736f5',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
  }
}

function createFileAsset(): FileAsset {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: fileAssetId,
    name: '千帆方案介绍',
    originalFilename: '千帆方案介绍.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: 1024,
    storageType: 'mock',
    storageKey: 'mock/qianfan.pdf',
    checksum: null,
    status: 'ACTIVE',
    owner: '解决方案组',
    description: null,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
  }
}

describe('PackageFileService', () => {
  let repository: jest.Mocked<PackageFileRepository>
  let service: PackageFileService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findActiveKnowledgePackageById: jest.fn(),
      findActiveFileAssetById: jest.fn(),
      findActiveByPackageAndFile: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<PackageFileRepository>

    repository.findActiveKnowledgePackageById.mockResolvedValue(createKnowledgePackage())
    repository.findActiveFileAssetById.mockResolvedValue(createFileAsset())
    repository.findActiveByPackageAndFile.mockResolvedValue(null)

    service = new PackageFileService(repository, {
      log: jest.fn(),
    } as never)
  })

  it('adds a file asset to a knowledge package', async () => {
    const packageFile = createPackageFile()
    repository.create.mockResolvedValue(packageFile)

    const result = await service.create({
      knowledgePackageId,
      fileAssetId,
      displayName: ' 千帆方案介绍 ',
      sortOrder: 10,
      isRequired: true,
      note: '售前必备材料',
      tags: [' 方案 ', '售前', '方案'],
      createdBy: '解决方案组',
    })

    expect(result).toEqual(packageFile)
    expect(repository.create).toHaveBeenCalledWith({
      knowledgePackage: {
        connect: {
          id: knowledgePackageId,
        },
      },
      fileAsset: {
        connect: {
          id: fileAssetId,
        },
      },
      displayName: '千帆方案介绍',
      sortOrder: 10,
      isRequired: true,
      note: '售前必备材料',
      tags: ['方案', '售前'],
      tagSearchText: '方案 售前',
      createdBy: '解决方案组',
    })
  })

  it('normalizes empty display name and note to null', async () => {
    repository.create.mockResolvedValue(createPackageFile({ displayName: null, note: null }))

    await service.create({
      knowledgePackageId,
      fileAssetId,
      displayName: '   ',
      sortOrder: 0,
      isRequired: false,
      note: '',
      createdBy: '解决方案组',
    })

    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ displayName: null, note: null, tags: [], tagSearchText: '' }))
  })

  it('rejects missing knowledge package', async () => {
    repository.findActiveKnowledgePackageById.mockResolvedValue(null)

    await expect(
      service.create({
        knowledgePackageId,
        fileAssetId,
        createdBy: '解决方案组',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Knowledge package not found',
    })
  })

  it('rejects missing file asset', async () => {
    repository.findActiveFileAssetById.mockResolvedValue(null)

    await expect(
      service.create({
        knowledgePackageId,
        fileAssetId,
        createdBy: '解决方案组',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'File asset not found',
    })
  })

  it('rejects duplicate active relation', async () => {
    repository.findActiveByPackageAndFile.mockResolvedValue(createPackageFile())

    await expect(
      service.create({
        knowledgePackageId,
        fileAssetId,
        createdBy: '解决方案组',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Package file relation already exists',
    })
  })

  it('lists package files with filters, keyword and sorting', async () => {
    const packageFile = createPackageFile()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([packageFile])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      knowledgePackageId,
      fileAssetId,
      isRequired: true,
      keyword: '千帆',
      sortBy: 'sortOrder',
      sortOrder: 'asc',
    })

    expect(result.items).toEqual([packageFile])
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        knowledgePackageId,
        fileAssetId,
        isRequired: true,
        OR: [
          {
            displayName: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
          {
            note: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
          {
            tagSearchText: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
          {
            createdBy: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
        ],
      },
      orderBy: {
        sortOrder: 'asc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('updates package file metadata with optimistic lock', async () => {
    const current = createPackageFile()
    const updated = createPackageFile({ isRequired: false, version: 2 })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(packageFileId, {
      isRequired: false,
      displayName: '',
      note: ' 更新后的检索描述 ',
      tags: [' 交付 ', '验收', '交付'],
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(packageFileId, 1, {
      displayName: null,
      sortOrder: undefined,
      isRequired: false,
      note: '更新后的检索描述',
      tags: ['交付', '验收'],
      tagSearchText: '交付 验收',
    })
  })

  it('reorders package file with optimistic lock', async () => {
    const current = createPackageFile()
    const updated = createPackageFile({ sortOrder: 100, version: 2 })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.reorder(packageFileId, {
      sortOrder: 100,
      version: 1,
    })

    expect(result.sortOrder).toBe(100)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(packageFileId, 1, { sortOrder: 100 })
  })

  it('soft deletes package file relation', async () => {
    repository.findActiveById.mockResolvedValue(createPackageFile())
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(packageFileId, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(packageFileId, 1)
  })

  it('returns not found when relation does not exist', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.findById(packageFileId)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Package file not found',
    })
  })

  it('returns version conflict when optimistic lock update fails', async () => {
    repository.findActiveById.mockResolvedValue(createPackageFile())
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(packageFileId, {
        note: '旧版本修改',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Package file version conflict',
    })
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveById.mockResolvedValue(null)

    try {
      await service.findById(packageFileId)
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
