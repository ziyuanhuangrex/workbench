import { HttpStatus } from '@nestjs/common'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { BusinessScene, BusinessStage, KnowledgePackage, MaterialType, Product } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { KnowledgePackageDetailRecord, KnowledgePackageRepository } from './knowledge-package.repository'
import { KnowledgePackageService } from './knowledge-package.service'
import { UpdateKnowledgePackageDto } from './dto/update-knowledge-package.dto'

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
    ipsId: 'iaas',
    category: '基础云',
    description: null,
    owner: null,
    tags: [],
    sortOrder: 0,
    isEnabled: true,
    createdAt: new Date('2026-07-15T00:00:00.000Z'),
    updatedAt: new Date('2026-07-15T00:00:00.000Z'),
    deletedAt: null,
    version: 1,
  }
}

function createPackageDetailRecord(overrides: Partial<KnowledgePackageDetailRecord> = {}): KnowledgePackageDetailRecord {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
    code: 'qianfan-solution-package',
    name: '千帆方案知识包',
    description: '千帆方案材料集合',
    owner: '解决方案组',
    status: 'ACTIVE',
    sortOrder: 10,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    version: 1,
    businessScene: { id: relationIds.businessSceneId, code: 'rd', name: '研发域' },
    businessStage: { id: relationIds.businessStageId, code: 'solution', name: '方案设计' },
    product: { id: relationIds.productId, code: 'qianfan', name: '千帆', category: 'AI引擎' },
    materialType: { id: relationIds.materialTypeId, code: 'ppt', name: '方案PPT' },
    packageFiles: [
      {
        id: '5e2b6c25-022e-4755-abd4-e1935e4aa501',
        displayName: '千帆方案PPT',
        sortOrder: 2,
        isRequired: true,
        note: '售前使用',
        tags: ['方案', '客户汇报'],
        createdAt: now,
        fileAsset: {
          id: 'b17f19b7-f13a-48a0-b63e-e7bfc687f8d6',
          name: '千帆方案PPT',
          originalFilename: 'qianfan.pptx',
          extension: 'pptx',
          mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          size: 2048,
          status: 'ACTIVE',
          isEnabled: true,
          description: '客户汇报材料',
          owner: '解决方案组',
          updatedAt: now,
          versions: [
            {
              id: '91b30f02-eea3-49ab-bf1c-3a40240b32e3',
              versionNumber: 3,
              originalFilename: 'qianfan-v3.pptx',
              extension: 'pptx',
              mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              size: BigInt('9007199254740993'),
              checksum: null,
              changeLog: '更新行业案例',
              createdBy: 'dev-system-admin',
              createdAt: now,
            },
          ],
        },
      },
    ],
    ...overrides,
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
      findActiveDetailById: jest.fn(),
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

  it('creates a knowledge package without workflow metadata', async () => {
    const knowledgePackage = createPackage({ businessStageId: null, materialTypeId: null })
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(knowledgePackage)

    const result = await service.create({
      code: 'optional-workflow-package',
      name: '仅一级入口知识包',
      owner: '解决方案组',
      status: 'DRAFT',
      sortOrder: 10,
      isEnabled: true,
      businessSceneId: relationIds.businessSceneId,
      productId: relationIds.productId,
      businessStageId: null,
      materialTypeId: null,
    })

    expect(result.businessStageId).toBeNull()
    expect(result.materialTypeId).toBeNull()
    expect(repository.findActiveBusinessStageById).not.toHaveBeenCalled()
    expect(repository.findActiveMaterialTypeById).not.toHaveBeenCalled()
  })

  it('rejects a work output without a workflow stage', async () => {
    repository.findByCode.mockResolvedValue(null)

    await expect(service.create({
      code: 'invalid-workflow-package',
      name: '非法工作产出组合',
      owner: '解决方案组',
      status: 'DRAFT',
      sortOrder: 10,
      isEnabled: true,
      businessSceneId: relationIds.businessSceneId,
      productId: relationIds.productId,
      businessStageId: null,
      materialTypeId: relationIds.materialTypeId,
    })).rejects.toMatchObject({
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'Work output requires a workflow stage',
    })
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
      name: undefined,
      description: undefined,
      owner: undefined,
      status: 'ACTIVE',
      sortOrder: undefined,
      isEnabled: undefined,
      businessSceneId: undefined,
      businessStageId: undefined,
      productId: undefined,
      materialTypeId: undefined,
    })
    expect(repository.findByCode).not.toHaveBeenCalled()
  })

  it('distinguishes omitted workflow fields from explicit null updates', async () => {
    const current = createPackage()
    const cleared = createPackage({ businessStageId: null, materialTypeId: null, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(cleared)
    repository.updateWithVersion.mockResolvedValue(1)

    await service.update(current.id, {
      version: current.version,
      businessStageId: null,
      materialTypeId: null,
    })

    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, expect.objectContaining({
      businessStageId: null,
      materialTypeId: null,
    }))
  })

  it('rejects code in update dto through whitelist validation', async () => {
    const dto = plainToInstance(UpdateKnowledgePackageDto, {
      code: 'new-code',
      name: '允许更新名称',
      version: 1,
    })

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    })

    expect(errors.some((error) => error.property === 'code')).toBe(true)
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

  it('returns version conflict when soft delete optimistic lock fails but package still exists', async () => {
    const knowledgePackage = createPackage()
    repository.findActiveById.mockResolvedValue(knowledgePackage)
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(knowledgePackage.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Knowledge package version conflict',
    })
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

  it('returns knowledge package detail with relation summaries, file count and string sizes', async () => {
    const detailRecord = createPackageDetailRecord()
    repository.findActiveDetailById.mockResolvedValue(detailRecord)

    const result = await service.findDetailById(detailRecord.id)

    expect(result.businessScene).toEqual({ id: relationIds.businessSceneId, code: 'rd', name: '研发域' })
    expect(result.businessStage).toEqual({ id: relationIds.businessStageId, code: 'solution', name: '方案设计' })
    expect(result.product).toEqual({ id: relationIds.productId, code: 'qianfan', name: '千帆', category: 'AI引擎' })
    expect(result.materialType).toEqual({ id: relationIds.materialTypeId, code: 'ppt', name: '方案PPT' })
    expect(result.fileCount).toBe(1)
    expect(result.files[0].tags).toEqual(['方案', '客户汇报'])
    expect(result.files[0].fileAsset.size).toBe('2048')
    expect(result.files[0].currentVersion?.size).toBe('9007199254740993')
    expect(result.files[0].currentVersion?.changeLog).toBe('更新行业案例')
    expect(repository.findActiveDetailById).toHaveBeenCalledTimes(1)
  })

  it('returns currentVersion null safely when a file asset has no current version', async () => {
    const detailRecord = createPackageDetailRecord({
      packageFiles: [
        {
          ...createPackageDetailRecord().packageFiles[0],
          fileAsset: {
            ...createPackageDetailRecord().packageFiles[0].fileAsset,
            versions: [],
          },
        },
      ],
    })
    repository.findActiveDetailById.mockResolvedValue(detailRecord)

    const result = await service.findDetailById(detailRecord.id)

    expect(result.files[0].currentVersion).toBeNull()
    expect(result.fileCount).toBe(1)
  })

  it('returns not found for missing or soft deleted detail', async () => {
    repository.findActiveDetailById.mockResolvedValue(null)

    await expect(service.findDetailById('6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e')).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Knowledge package not found',
    })
  })
})
