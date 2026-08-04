import { HttpStatus } from '@nestjs/common'
import { Product } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { ProductRepository } from './product.repository'
import { ProductService } from './product.service'
import { OperationAuditService } from '../operation-audit/operation-audit.service'

function createProduct(overrides: Partial<Product> = {}): Product {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: '73f945ad-8356-42f3-80e3-064e0c90db2f',
    code: 'qianfan',
    name: '千帆大模型平台',
    ipsId: 'paas',
    category: 'AI',
    description: '大模型平台产品',
    owner: null,
    tags: [],
    sortOrder: 10,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

describe('ProductService', () => {
  let repository: jest.Mocked<ProductRepository>
  let service: ProductService
  let audit: jest.Mocked<OperationAuditService>

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByCode: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<ProductRepository>

    audit = { recordSuccess: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<OperationAuditService>
    service = new ProductService(repository, {
      log: jest.fn(),
    } as never, audit)
  })

  it('lists active products with keyword search and pagination metadata', async () => {
    const product = createProduct()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([product])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      keyword: '千帆',
      category: 'AI',
      sortBy: 'sortOrder',
      sortOrder: 'asc',
    })

    expect(result.items).toEqual([product])
    expect(result.pagination.total).toBe(1)
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        category: 'AI',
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

  it('passes category as an exact filter and allows category sorting', async () => {
    repository.count.mockResolvedValue(0)
    repository.findMany.mockResolvedValue([])

    await service.list({
      page: 2,
      pageSize: 10,
      category: '基础云',
      sortBy: 'category',
      sortOrder: 'desc',
    })

    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        category: '基础云',
      },
      orderBy: {
        category: 'desc',
      },
      skip: 10,
      take: 10,
    })
  })

  it('creates a product with category', async () => {
    const product = createProduct({
      category: '基础云',
    })
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(product)

    const result = await service.create({
      code: 'gpu-package',
      name: 'GPU售卖套餐list',
      ipsId: 'iaas',
      category: '基础云',
      sortOrder: 10,
      isEnabled: true,
    })

    expect(result.category).toBe('基础云')
    expect(repository.create).toHaveBeenCalledWith({
      code: 'gpu-package',
      name: 'GPU售卖套餐list',
      category: '基础云',
      ipsId: 'iaas',
      description: null,
      owner: null,
      tags: [],
      sortOrder: 10,
      isEnabled: true,
    })
    expect(audit.recordSuccess).not.toHaveBeenCalled()
  })

  it('records one safe product create audit when request context is provided', async () => {
    const product = createProduct({ ipsId: 'iaas', category: '新属性' })
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(product)

    await service.create({
      code: 'new-product', name: '新产品', ipsId: 'iaas', category: '新属性', tags: [], sortOrder: 0, isEnabled: true,
    }, { actorUserId: '11111111-1111-4111-8111-111111111111', requestId: 'request-1' })

    expect(audit.recordSuccess).toHaveBeenCalledTimes(1)
    expect(audit.recordSuccess).toHaveBeenCalledWith(expect.objectContaining({
      action: 'product:create', resourceType: 'product', resourceId: product.id,
    }))
  })

  it('rejects empty category when service is called directly', async () => {
    repository.findByCode.mockResolvedValue(null)

    await expect(
      service.create({
      code: 'empty-category',
      name: '空分类产品',
      ipsId: 'iaas',
      category: '   ',
      tags: [],
        sortOrder: 10,
        isEnabled: true,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'Product category is required',
    })
  })

  it('rejects duplicate product code when creating', async () => {
    repository.findByCode.mockResolvedValue(createProduct())

    await expect(
      service.create({
      code: 'qianfan',
      name: '千帆大模型平台',
      ipsId: 'paas',
      category: 'AI',
      tags: [],
        sortOrder: 10,
        isEnabled: true,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Product code already exists',
    })
  })

  it('rejects duplicate product code even when the existing product is soft deleted', async () => {
    repository.findByCode.mockResolvedValue(
      createProduct({
        deletedAt: new Date('2026-07-15T01:00:00.000Z'),
      }),
    )

    await expect(
      service.create({
      code: 'qianfan',
      name: '千帆大模型平台',
      ipsId: 'paas',
      category: 'AI',
      tags: [],
        sortOrder: 10,
        isEnabled: true,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Product code already exists',
    })
  })

  it('updates a product enabled state with optimistic lock', async () => {
    const current = createProduct()
    const updated = createProduct({
      isEnabled: false,
      category: '大模型',
      version: 2,
    })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      category: '大模型',
      isEnabled: false,
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      name: undefined,
      category: '大模型',
      description: undefined,
      sortOrder: undefined,
      isEnabled: false,
    })
  })

  it('returns a version conflict when optimistic lock update fails', async () => {
    const current = createProduct()
    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        name: '千帆更新',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Product version conflict',
    })
  })

  it('returns not found when optimistic lock update fails and product no longer exists', async () => {
    const current = createProduct()
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(null)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        name: '千帆更新',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Product not found',
    })
  })

  it('soft deletes an existing product', async () => {
    const product = createProduct()
    repository.findActiveById.mockResolvedValue(product)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(product.id, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(product.id, 1)
  })

  it('returns not found when soft delete fails and product does not exist', async () => {
    const product = createProduct()
    repository.findActiveById.mockResolvedValueOnce(product).mockResolvedValueOnce(null)
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(product.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Product not found',
    })
  })

  it('returns not found when deleting a missing product', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.delete('73f945ad-8356-42f3-80e3-064e0c90db2f', 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Product not found',
    })
  })

  it('returns version conflict when soft delete fails but product still exists', async () => {
    const product = createProduct()
    repository.findActiveById.mockResolvedValue(product)
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(product.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Product version conflict',
    })
  })

  it('returns not found when product does not exist', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.findById('73f945ad-8356-42f3-80e3-064e0c90db2f')).rejects.toMatchObject<
      Partial<BusinessException>
    >({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Product not found',
    })
  })

  it('uses HTTP 404 for not found product exception', async () => {
    repository.findActiveById.mockResolvedValue(null)

    try {
      await service.findById('73f945ad-8356-42f3-80e3-064e0c90db2f')
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
