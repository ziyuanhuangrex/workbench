import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { BusinessStage, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { BusinessStageRepository } from '../src/modules/business-stage/business-stage.repository'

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

type BusinessStageOrderField = 'code' | 'name' | 'sortOrder' | 'createdAt' | 'updatedAt'

class InMemoryBusinessStageRepository {
  private readonly items: BusinessStage[] = []

  async count(where: Prisma.BusinessStageWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.BusinessStageWhereInput
    orderBy: Prisma.BusinessStageOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<BusinessStage[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [BusinessStageOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<BusinessStage | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findByCode(code: string): Promise<BusinessStage | null> {
    return this.items.find((item) => item.code === code) ?? null
  }

  async create(data: Prisma.BusinessStageCreateInput): Promise<BusinessStage> {
    const now = new Date()
    const item: BusinessStage = {
      id: randomUUID(),
      code: data.code,
      name: data.name,
      description: typeof data.description === 'string' ? data.description : null,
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

  async updateWithVersion(id: string, version: number, data: Prisma.BusinessStageUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      code: typeof data.code === 'string' ? data.code : current.code,
      name: typeof data.name === 'string' ? data.name : current.name,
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

  private filterItems(where: Prisma.BusinessStageWhereInput): BusinessStage[] {
    const keyword = this.extractKeyword(where)

    if (!keyword) {
      return this.activeItems()
    }

    return this.activeItems().filter((item) =>
      [item.code, item.name].some((value) => value.toLowerCase().includes(keyword)),
    )
  }

  private extractKeyword(where: Prisma.BusinessStageWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { code?: { contains?: string } }

      return typeof candidate.code?.contains === 'string'
    }) as { code?: { contains?: string } } | undefined

    return firstContains?.code?.contains?.toLowerCase()
  }

  private activeItems(): BusinessStage[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private compareValues(left: string | number | boolean | Date | null, right: string | number | boolean | Date | null): number {
    if (left instanceof Date && right instanceof Date) {
      return left.getTime() - right.getTime()
    }

    return String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN')
  }
}

describe('BusinessStage API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(BusinessStageRepository)
      .useClass(InMemoryBusinessStageRepository)
      .overrideProvider(AuthUserRepository)
      .useValue(e2eAuthUserRepository)
      .overrideProvider(EffectivePermissionService)
      .useValue(e2ePermissionService)
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('creates, searches, reads, updates and soft deletes a business stage', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/business-stages')
      .send({
        code: 'solution',
        name: '方案设计',
        description: '方案设计阶段',
        sortOrder: 20,
        isEnabled: true,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.data.id).toBeDefined()
    expect(createResponse.body.data.version).toBe(1)

    const id = createResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app)
      .get('/api/v1/business-stages?page=1&pageSize=20&keyword=方案&sortBy=sortOrder&sortOrder=asc')
      .expect(200)

    expect(listResponse.body.success).toBe(true)
    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/business-stages/${id}`).expect(200)

    expect(detailResponse.body.data.code).toBe('solution')

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/business-stages/${id}`)
      .send({
        isEnabled: false,
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.isEnabled).toBe(false)
    expect(updateResponse.body.data.version).toBe(2)

    await authenticatedRequest(app)
      .put(`/api/v1/business-stages/${id}`)
      .send({
        name: '旧版本阶段',
        version: 1,
      })
      .expect(409)

    await authenticatedRequest(app).delete(`/api/v1/business-stages/${id}?version=2`).expect(204)

    await authenticatedRequest(app).get(`/api/v1/business-stages/${id}`).expect(404)
  })

  it('validates create payloads with the global validation pipeline', async () => {
    const response = await authenticatedRequest(app)
      .post('/api/v1/business-stages')
      .send({
        code: '阶段编码',
        name: '',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })
})
