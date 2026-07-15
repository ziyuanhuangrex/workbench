import { HttpStatus } from '@nestjs/common'
import { BusinessScene, BusinessStage, KnowledgePackage, MaterialType, Product } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { KnowledgePackageRepository } from './knowledge-package.repository'
import { KnowledgePackageService } from './knowledge-package.service'

const relationIds = {
  businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
  businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
  productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
  materialTypeId: 'c0feb827-9963-45d1-8844-169517b7bc2a',
}

function createPackage(overrides: Partial<KnowledgePackage> = {}): KnowledgePackage {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
    code: 'qianfan-solution-package',
    name: '千帆方案知识包',
    description: '千帆方案材料集合',
    owner: '解决方案组',
    status: 'DRAFT',
    sortOrder: 10,
    isEnabled: true,
    ...relationIds,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createRelation(): BusinessScene & BusinessStage & Product & MaterialType {
  return {
    id: 'relation-id',
    code: 'relation-code',
    name: '关联实体',
    category: '基础云',
    description: null,
    sortOrder: 0,
    isEnabled: true,
    createdAt: new Date('2026-07-15T00:00:00.000Z'),
    updatedAt: new Date('2026-07-15T00:00:00.000Z'),
    deletedAt: null,
    version: 1,
  }
}

describe('KnowledgePackageService', () => {
  let repository: jest.Mocked<KnowledgePackageRepository>
  let service: KnowledgePackageService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByCode: jest.fn(),
      findActiveBusinessSceneById: jest.fn(),
      findActiveBusinessStageById: jest.fn(),
      findActiveProductById: jest.fn(),
      findActiveMaterialTypeById: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<KnowledgePackageRepository>

    repository.findActiveBusinessSceneById.mockResolvedValue(createRelation())
    repository.findActiveBusinessStageById.mockResolvedValue(createRelation())
    repository.findActiveProductById.mockResolvedValue(createRelation())
    repository.findActiveMaterialTypeById.mockResolvedValue(createRelation())

    service = new KnowledgePackageService(repository, {
      log: jest.fn(),
    } as never)
  })

  it('lists knowledge packages with filters, keyword search and pagination metadata', async () => {
    const knowledgePackage = createPackage()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([knowledgePackage])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      keyword: '千帆',
      status: 'ACTIVE',
      isEnabled: true,
      ...relationIds,
      sortBy: 'sortOrder',
      sortOrder: 'asc',
    })

    expect(result.items).toEqual([knowledgePackage])
    expect(result.pagination.total).toBe(1)
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        ...relationIds,
        status: 'ACTIVE',
        isEnabled: true,
        OR: [
          {
            code: {
              contains: '千帆',
              mode: 'insensitive',
            },
          },
          {
            name: {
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
        ],
      },
      orderBy: {
        sortOrder: 'asc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('creates a knowledge package after validating relations', async () => {
    const knowledgePackage = createPackage()
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(knowledgePackage)

    const result = await service.create({
      code: 'qianfan-solution-package',
      name: '千帆方案知识包',
      description: '千帆方案材料集合',
      owner: '解决方案组',
      status: 'DRAFT',
      sortOrder: 10,
      isEnabled: true,
      ...relationIds,
    })

    expect(result).toEqual(knowledgePackage)
    expect(repository.findActiveBusinessSceneById).toHaveBeenCalledWith(relationIds.businessSceneId)
    expect(repository.findActiveBusinessStageById).toHaveBeenCalledWith(relationIds.businessStageId)
    expect(repository.findActiveProductById).toHaveBeenCalledWith(relationIds.productId)
    expect(repository.findActiveMaterialTypeById).toHaveBeenCalledWith(relationIds.materialTypeId)
  })

  it('rejects duplicate knowledge package code', async () => {
    repository.findByCode.mockResolvedValue(createPackage())

    await expect(
      service.create({
        code: 'qianfan-solution-package',
        name: '千帆方案知识包',
        owner: '解决方案组',
        status: 'DRAFT',
        sortOrder: 10,
        isEnabled: true,
        ...relationIds,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Knowledge package code already exists',
    })
  })

  it('returns not found when a relation does not exist', async () => {
    repository.findByCode.mockResolvedValue(null)
    repository.findActiveProductById.mockResolvedValue(null)

    await expect(
      service.create({
        code: 'qianfan-solution-package',
        name: '千帆方案知识包',
        owner: '解决方案组',
        status: 'DRAFT',
        sortOrder: 10,
        isEnabled: true,
        ...relationIds,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Product not found',
    })
  })

  it('updates a knowledge package with optimistic lock', async () => {
    const current = createPackage()
    const updated = createPackage({
      status: 'ACTIVE',
      version: 2,
    })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      status: 'ACTIVE',
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      code: undefined,
      name: undefined,
      description: undefined,
      owner: undefined,
      status: 'ACTIVE',
      sortOrder: undefined,
      isEnabled: undefined,
      businessScene: undefined,
      businessStage: undefined,
      product: undefined,
      materialType: undefined,
    })
  })

  it('returns version conflict when optimistic lock update fails but package still exists', async () => {
    const current = createPackage()
    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        status: 'ACTIVE',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Knowledge package version conflict',
    })
  })

  it('returns not found when optimistic lock update fails and package no longer exists', async () => {
    const current = createPackage()
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(null)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        status: 'ACTIVE',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Knowledge package not found',
    })
  })

  it('soft deletes an existing knowledge package', async () => {
    const knowledgePackage = createPackage()
    repository.findActiveById.mockResolvedValue(knowledgePackage)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(knowledgePackage.id, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(knowledgePackage.id, 1)
  })

  it('returns not found when deleting a missing knowledge package', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.delete('6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e', 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Knowledge package not found',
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
