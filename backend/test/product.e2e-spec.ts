import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Prisma, Product } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { ProductRepository } from '../src/modules/product/product.repository'
import { OperationAuditService } from '../src/modules/operation-audit/operation-audit.service'

const AUTHENTICATED_TEST_USER = 'dev-system-admin'

const e2eAuthUserRepository = {
  findByUsername: jest.fn(async (username: string) =>
    username === AUTHENTICATED_TEST_USER
      ? {
          id: '11111111-1111-4111-8111-111111111111',
          externalId: null,
          username: AUTHENTICATED_TEST_USER,
          displayName: 'Dev System Admin',
          departmentId: null,
          userType: 'INTERNAL',
          status: 'ACTIVE',
          isSystem: true,
          deletedAt: null,
        }
      : null,
  ),
  findByExternalId: jest.fn(async () => null),
}

const e2ePermissionService = {
  getEffectivePermissions: jest.fn(async () => new Set(ALL_PERMISSION_CODES)),
}

function authenticatedRequest(app: INestApplication) {
  const server = app.getHttpServer()

  return {
    get: (url: string) => request(server).get(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
    post: (url: string) => request(server).post(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
    put: (url: string) => request(server).put(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
    patch: (url: string) => request(server).patch(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
    delete: (url: string) => request(server).delete(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
  }
}

type ProductOrderField = 'code' | 'name' | 'category' | 'sortOrder' | 'createdAt' | 'updatedAt'

class InMemoryProductRepository {
  private readonly items: Product[] = []

  async count(where: Prisma.ProductWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.ProductWhereInput
    orderBy: Prisma.ProductOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<Product[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [ProductOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<Product | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findByCode(code: string): Promise<Product | null> {
    return this.items.find((item) => item.code === code) ?? null
  }

  async create(data: Prisma.ProductCreateInput): Promise<Product> {
    const now = new Date()
    const item: Product = {
      id: randomUUID(),
      code: data.code,
      name: data.name,
      ipsId: typeof data.ipsId === 'string' ? data.ipsId : 'saas',
      category: data.category,
      description: typeof data.description === 'string' ? data.description : null,
      owner: typeof data.owner === 'string' ? data.owner : null,
      tags: Array.isArray(data.tags) ? data.tags : [],
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return item
  }

  async updateWithVersion(id: string, version: number, data: Prisma.ProductUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      code: typeof data.code === 'string' ? data.code : current.code,
      name: typeof data.name === 'string' ? data.name : current.name,
      category: typeof data.category === 'string' ? data.category : current.category,
      description: typeof data.description === 'string' ? data.description : current.description,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : current.sortOrder,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : current.isEnabled,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  async softDeleteWithVersion(id: string, version: number): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      deletedAt: new Date(),
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  private filterItems(where: Prisma.ProductWhereInput): Product[] {
    const keyword = this.extractKeyword(where)
    const category = typeof where.category === 'string' ? where.category : undefined

    const categoryItems = category ? this.activeItems().filter((item) => item.category === category) : this.activeItems()

    if (!keyword) {
      return categoryItems
    }

    return categoryItems.filter((item) =>
      [item.code, item.name, item.description ?? ''].some((value) => value.toLowerCase().includes(keyword)),
    )
  }

  private extractKeyword(where: Prisma.ProductWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { code?: { contains?: string } }

      return typeof candidate.code?.contains === 'string'
    }) as { code?: { contains?: string } } | undefined

    return firstContains?.code?.contains?.toLowerCase()
  }

  private activeItems(): Product[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private compareValues(left: string | number | boolean | Date | null, right: string | number | boolean | Date | null): number {
    if (left instanceof Date && right instanceof Date) {
      return left.getTime() - right.getTime()
    }

    return String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN')
  }
}

describe('Product API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ProductRepository)
      .useClass(InMemoryProductRepository)
      .overrideProvider(AuthUserRepository)
      .useValue(e2eAuthUserRepository)
      .overrideProvider(EffectivePermissionService)
      .useValue(e2ePermissionService)
      .overrideProvider(OperationAuditService)
      .useValue({ recordSuccess: jest.fn().mockResolvedValue(undefined) })
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('creates, searches, reads, updates and soft deletes a product', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/products')
      .send({
        code: 'qianfan',
        name: '千帆大模型平台',
        ipsId: 'paas',
        category: 'AI',
        description: '企业大模型产品',
        sortOrder: 10,
        isEnabled: true,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.data.id).toBeDefined()
    expect(createResponse.body.data.category).toBe('AI')
    expect(createResponse.body.data.version).toBe(1)

    const id = createResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app)
      .get('/api/v1/products?page=1&pageSize=20&keyword=千帆&category=AI&sortBy=category&sortOrder=asc')
      .expect(200)

    expect(listResponse.body.success).toBe(true)
    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/products/${id}`).expect(200)

    expect(detailResponse.body.data.code).toBe('qianfan')

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/products/${id}`)
      .send({
        category: '大模型',
        isEnabled: false,
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.isEnabled).toBe(false)
    expect(updateResponse.body.data.category).toBe('大模型')
    expect(updateResponse.body.data.version).toBe(2)

    await authenticatedRequest(app)
      .put(`/api/v1/products/${id}`)
      .send({
        name: '千帆旧版本更新',
        version: 1,
      })
      .expect(409)

    await authenticatedRequest(app).delete(`/api/v1/products/${id}?version=2`).expect(204)

    await authenticatedRequest(app).get(`/api/v1/products/${id}`).expect(404)
  })

  it('validates create payloads with the global validation pipeline', async () => {
    const response = await authenticatedRequest(app)
      .post('/api/v1/products')
      .send({
        code: '产品编码',
        name: '',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })

  it('rejects missing category and empty category', async () => {
    await authenticatedRequest(app)
      .post('/api/v1/products')
      .send({
        code: 'missing-category',
        name: '缺少分类产品',
      })
      .expect(400)

    const emptyCategoryResponse = await authenticatedRequest(app)
      .post('/api/v1/products')
      .send({
        code: 'empty-category',
        name: '空分类产品',
        category: '   ',
      })
      .expect(400)

    expect(emptyCategoryResponse.body.code).toBe('VALIDATION_ERROR')
  })

  it('rejects code updates through the global whitelist validation', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/products')
      .send({
        code: 'code-update-check',
        name: '编码更新校验',
        ipsId: 'iaas',
        category: '基础云',
      })
      .expect(201)

    await authenticatedRequest(app)
      .put(`/api/v1/products/${createResponse.body.data.id}`)
      .send({
        code: 'new-code',
        version: 1,
      })
      .expect(400)
  })

  it('distinguishes not found and version conflict for update and delete', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/products')
      .send({
        code: 'conflict-check',
        name: '冲突校验产品',
        ipsId: 'paas',
        category: 'AI',
      })
      .expect(201)

    const id = createResponse.body.data.id as string

    await authenticatedRequest(app)
      .put('/api/v1/products/73f945ad-8356-42f3-80e3-064e0c90db2f')
      .send({
        name: '不存在产品',
        version: 1,
      })
      .expect(404)

    await authenticatedRequest(app)
      .put(`/api/v1/products/${id}`)
      .send({
        name: '错误版本',
        version: 99,
      })
      .expect(409)

    await authenticatedRequest(app)
      .delete('/api/v1/products/73f945ad-8356-42f3-80e3-064e0c90db2f?version=1')
      .expect(404)

    await authenticatedRequest(app).delete(`/api/v1/products/${id}?version=99`).expect(409)
  })
})
