import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Favorite, KnowledgePackage, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { FavoriteRecord, FavoriteRepository } from '../src/modules/favorite/favorite.repository'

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

type FavoriteOrderField = 'createdAt' | 'updatedAt'

const existingPackageId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const AUTHENTICATED_TEST_USER_ID = '11111111-1111-4111-8111-111111111111'

class InMemoryFavoriteRepository {
  private readonly items: Favorite[] = []

  async count(where: Prisma.FavoriteWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.FavoriteWhereInput
    orderBy: Prisma.FavoriteOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<FavoriteRecord[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [FavoriteOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => (left[sortBy].getTime() - right[sortBy].getTime()) * multiplier)
      .slice(params.skip, params.skip + params.take)
      .map((item) => this.toRecord(item))
  }

  async findActiveById(id: string): Promise<Favorite | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findActiveRecordById(id: string): Promise<FavoriteRecord | null> {
    const item = this.activeItems().find((favorite) => favorite.id === id)

    return item ? this.toRecord(item) : null
  }

  async findActiveKnowledgePackageById(id: string): Promise<KnowledgePackage | null> {
    if (id !== existingPackageId) {
      return null
    }

    return this.createKnowledgePackage()
  }

  async findActiveByUserAndPackage(userKeyValue: string, knowledgePackageId: string): Promise<FavoriteRecord | null> {
    const item =
      this.activeItems().find((favorite) => favorite.userKey === userKeyValue && favorite.knowledgePackageId === knowledgePackageId) ??
      null

    return item ? this.toRecord(item) : null
  }

  async findAnyByUserAndPackage(userKeyValue: string, knowledgePackageId: string): Promise<FavoriteRecord | null> {
    const item =
      this.items
        .filter((favorite) => favorite.userKey === userKeyValue && favorite.knowledgePackageId === knowledgePackageId)
        .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime())[0] ?? null

    return item ? this.toRecord(item) : null
  }

  async create(data: Prisma.FavoriteCreateInput): Promise<FavoriteRecord> {
    const now = new Date()
    const item: Favorite = {
      id: randomUUID(),
      userKey: data.userKey,
      userId: AUTHENTICATED_TEST_USER_ID,
      knowledgePackageId: this.readConnectId(data.knowledgePackage) ?? existingPackageId,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return this.toRecord(item)
  }

  async restore(id: string): Promise<FavoriteRecord> {
    const index = this.items.findIndex((item) => item.id === id)

    if (index < 0) {
      throw new Error('Favorite not found')
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      deletedAt: null,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return this.toRecord(this.items[index])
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

  private filterItems(where: Prisma.FavoriteWhereInput): Favorite[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.userKey || item.userKey === where.userKey)
      .filter((item) => !where.knowledgePackageId || item.knowledgePackageId === where.knowledgePackageId)
      .filter(() => {
        if (!keyword) {
          return true
        }

        const knowledgePackage = this.createKnowledgePackage()

        return [knowledgePackage.code, knowledgePackage.name].some((value) => value.toLowerCase().includes(keyword))
      })
  }

  private extractKeyword(where: Prisma.FavoriteWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { knowledgePackage?: { code?: { contains?: string } } }

      return typeof candidate.knowledgePackage?.code?.contains === 'string'
    }) as { knowledgePackage?: { code?: { contains?: string } } } | undefined

    return firstContains?.knowledgePackage?.code?.contains?.toLowerCase()
  }

  private activeItems(): Favorite[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private toRecord(item: Favorite): FavoriteRecord {
    return {
      ...item,
      knowledgePackage: {
        id: existingPackageId,
        code: 'qianfan-package',
        name: '千帆知识包',
        status: 'ACTIVE',
        isEnabled: true,
        businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
        businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
        productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
        materialTypeId: '63e31765-e56d-4984-a3b6-5fcf2a5736f5',
      },
    }
  }

  private createKnowledgePackage(): KnowledgePackage {
    const now = new Date('2026-07-15T00:00:00.000Z')

    return {
      id: existingPackageId,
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

  private readConnectId(value: unknown): string | undefined {
    if (!value || typeof value !== 'object') {
      return undefined
    }

    const connect = (value as { connect?: unknown }).connect

    if (!connect || typeof connect !== 'object') {
      return undefined
    }

    const id = (connect as { id?: unknown }).id

    return typeof id === 'string' ? id : undefined
  }
}

describe('Favorite API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(FavoriteRepository)
      .useClass(InMemoryFavoriteRepository)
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

  it('creates, lists, reads, checks status and removes a favorite', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .set('x-request-id', 'stage-15-favorite-request')
      .send({
        knowledgePackageId: existingPackageId,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.requestId).toBe('stage-15-favorite-request')
    expect(createResponse.header['x-request-id']).toBe(createResponse.body.requestId)
    expect(createResponse.body.data.userKey).toBe(AUTHENTICATED_TEST_USER_ID)

    const id = createResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app).get('/api/v1/favorites?page=1&pageSize=20&keyword=千帆').expect(200)

    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.items[0].knowledgePackage.name).toBe('千帆知识包')

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/favorites/${id}`).expect(200)

    expect(detailResponse.body.data.knowledgePackageId).toBe(existingPackageId)

    const statusResponse = await authenticatedRequest(app)
      .get(`/api/v1/favorites/status?knowledgePackageId=${existingPackageId}`)
      .expect(200)

    expect(statusResponse.body.data.isFavorited).toBe(true)
    expect(statusResponse.body.data.favorite.id).toBe(id)

    await authenticatedRequest(app).delete(`/api/v1/favorites/${id}?version=1`).expect(204)
    await authenticatedRequest(app).get(`/api/v1/favorites/${id}`).expect(404)

    const removedStatusResponse = await authenticatedRequest(app)
      .get(`/api/v1/favorites/status?knowledgePackageId=${existingPackageId}`)
      .expect(200)

    expect(removedStatusResponse.body.data.isFavorited).toBe(false)
  })

  it('returns not found for missing knowledge package', async () => {
    await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .send({
        knowledgePackageId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
      })
      .expect(404)
  })

  it('returns existing favorite for duplicate active POST idempotently', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .send({
        knowledgePackageId: existingPackageId,
      })
      .expect(201)

    const duplicateResponse = await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .send({
        knowledgePackageId: existingPackageId,
      })
      .expect(201)

    expect(duplicateResponse.body.data.id).toBe(createResponse.body.data.id)
    expect(duplicateResponse.body.data.version).toBe(createResponse.body.data.version)
  })

  it('restores a soft deleted favorite with the original id', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .send({
        knowledgePackageId: existingPackageId,
      })
      .expect(201)

    const id = createResponse.body.data.id as string
    const version = createResponse.body.data.version as number

    await authenticatedRequest(app).delete(`/api/v1/favorites/${id}?version=${version}`).expect(204)

    const restoreResponse = await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .send({
        knowledgePackageId: existingPackageId,
      })
      .expect(201)

    expect(restoreResponse.body.data.id).toBe(id)
    expect(restoreResponse.body.data.deletedAt).toBeNull()
    expect(restoreResponse.body.data.version).toBe(version + 2)

    const listResponse = await authenticatedRequest(app).get('/api/v1/favorites?page=1&pageSize=20').expect(200)

    expect(listResponse.body.data.items).toHaveLength(1)
  })

  it('keeps optimistic lock behavior when canceling favorite', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .send({
        knowledgePackageId: existingPackageId,
      })
      .expect(201)

    await authenticatedRequest(app).delete(`/api/v1/favorites/${createResponse.body.data.id}?version=2`).expect(409)
  })

  it('validates invalid uuid and create payloads with the global validation pipeline', async () => {
    await authenticatedRequest(app).get('/api/v1/favorites/not-a-uuid').expect(400)

    const response = await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .send({
        knowledgePackageId: existingPackageId,
      })
      .expect(201)

    expect(response.body.success).toBe(true)
    expect(response.body.data.knowledgePackageId).toBe(existingPackageId)
  })

  it('rejects client-supplied favorite owner identity', async () => {
    await authenticatedRequest(app)
      .get(`/api/v1/favorites/status?knowledgePackageId=${existingPackageId}&userKey=${AUTHENTICATED_TEST_USER_ID}`)
      .expect(400)

    await authenticatedRequest(app)
      .post('/api/v1/favorites')
      .send({ knowledgePackageId: existingPackageId, userId: AUTHENTICATED_TEST_USER_ID })
      .expect(400)
  })
})
