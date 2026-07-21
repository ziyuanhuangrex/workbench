import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { BusinessScene, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { BusinessSceneRepository } from '../src/modules/business-scene/business-scene.repository'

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

type BusinessSceneOrderField = 'code' | 'name' | 'sortOrder' | 'createdAt' | 'updatedAt'

class InMemoryBusinessSceneRepository {
  private readonly items: BusinessScene[] = []

  async count(): Promise<number> {
    return this.activeItems().length
  }

  async findMany(params: {
    orderBy: Prisma.BusinessSceneOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<BusinessScene[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [BusinessSceneOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return [...this.activeItems()]
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<BusinessScene | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findByCode(code: string): Promise<BusinessScene | null> {
    return this.items.find((item) => item.code === code) ?? null
  }

  async create(data: Prisma.BusinessSceneCreateInput): Promise<BusinessScene> {
    const now = new Date()
    const item: BusinessScene = {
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

  async updateWithVersion(id: string, version: number, data: Prisma.BusinessSceneUpdateInput): Promise<number> {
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

  async softDelete(id: string): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.deletedAt === null)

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

  private activeItems(): BusinessScene[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private compareValues(left: string | number | boolean | Date | null, right: string | number | boolean | Date | null): number {
    if (left instanceof Date && right instanceof Date) {
      return left.getTime() - right.getTime()
    }

    return String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN')
  }
}

describe('BusinessScene API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(BusinessSceneRepository)
      .useClass(InMemoryBusinessSceneRepository)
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

  it('creates, lists, reads, updates and soft deletes a business scene', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/business-scenes')
      .send({
        code: 'research',
        name: '研发域',
        description: '研发业务场景',
        sortOrder: 10,
        isEnabled: true,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.data.id).toBeDefined()
    expect(createResponse.body.data.version).toBe(1)

    const id = createResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app)
      .get('/api/v1/business-scenes?page=1&pageSize=20&sortBy=sortOrder&sortOrder=asc')
      .expect(200)

    expect(listResponse.body.success).toBe(true)
    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/business-scenes/${id}`).expect(200)

    expect(detailResponse.body.data.code).toBe('research')

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/business-scenes/${id}`)
      .send({
        name: '研发域更新',
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.name).toBe('研发域更新')
    expect(updateResponse.body.data.version).toBe(2)

    await authenticatedRequest(app)
      .put(`/api/v1/business-scenes/${id}`)
      .send({
        name: '研发域旧版本更新',
        version: 1,
      })
      .expect(409)

    await authenticatedRequest(app).delete(`/api/v1/business-scenes/${id}`).expect(204)

    await authenticatedRequest(app).get(`/api/v1/business-scenes/${id}`).expect(404)
  })

  it('validates create payloads with the global validation pipeline', async () => {
    const response = await authenticatedRequest(app)
      .post('/api/v1/business-scenes')
      .send({
        code: '研发域',
        name: '',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })
})
