import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { BusinessScene, BusinessStage, KnowledgePackage, MaterialType, Prisma, Product } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { DatabaseService } from '../src/infrastructure/database/database.service'
import {
  KnowledgePackageDetailRecord,
  KnowledgePackageRepository,
} from '../src/modules/knowledge-package/knowledge-package.repository'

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

type KnowledgePackageOrderField = 'code' | 'name' | 'status' | 'sortOrder' | 'createdAt' | 'updatedAt'

const relationIds = {
  businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
  businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
  productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
  materialTypeId: 'c0feb827-9963-45d1-8844-169517b7bc2a',
}

function readConnectId(value: unknown): string | undefined {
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

class FakeDatabaseService {
  async onModuleInit(): Promise<void> {}

  async onModuleDestroy(): Promise<void> {}
}

class InMemoryKnowledgePackageRepository {
  private readonly items: KnowledgePackage[] = []

  async count(where: Prisma.KnowledgePackageWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.KnowledgePackageWhereInput
    orderBy: Prisma.KnowledgePackageOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<KnowledgePackage[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [KnowledgePackageOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
      .map((item) => this.cloneKnowledgePackage(item))
  }

  async findActiveById(id: string): Promise<KnowledgePackage | null> {
    const item = this.activeItems().find((candidate) => candidate.id === id)

    return item ? this.cloneKnowledgePackage(item) : null
  }

  async findActiveDetailById(id: string): Promise<KnowledgePackageDetailRecord | null> {
    const item = this.activeItems().find((candidate) => candidate.id === id)

    if (!item) {
      return null
    }

    return {
      id: item.id,
      code: item.code,
      name: item.name,
      description: item.description,
      owner: item.owner,
      status: item.status,
      sortOrder: item.sortOrder,
      isEnabled: item.isEnabled,
      createdAt: new Date(item.createdAt),
      updatedAt: new Date(item.updatedAt),
      version: item.version,
      businessScene: this.createBusinessSceneSummary(item.businessSceneId),
      businessStage: item.businessStageId ? this.createBusinessStageSummary(item.businessStageId) : null,
      product: this.createProductSummary(item.productId),
      materialType: item.materialTypeId ? this.createMaterialTypeSummary(item.materialTypeId) : null,
      packageFiles: [],
    }
  }

  async findByCode(code: string): Promise<KnowledgePackage | null> {
    return this.items.find((item) => item.code === code) ?? null
  }

  async findActiveBusinessSceneById(id: string): Promise<BusinessScene | null> {
    return id === relationIds.businessSceneId ? this.createBusinessScene(id) : null
  }

  async findActiveBusinessStageById(id: string): Promise<BusinessStage | null> {
    return id === relationIds.businessStageId ? this.createBusinessStage(id) : null
  }

  async findActiveProductById(id: string): Promise<Product | null> {
    return id === relationIds.productId ? this.createProduct(id) : null
  }

  async findActiveMaterialTypeById(id: string): Promise<MaterialType | null> {
    return id === relationIds.materialTypeId ? this.createMaterialType(id) : null
  }

  async create(data: Prisma.KnowledgePackageCreateInput): Promise<KnowledgePackage> {
    const now = new Date()
    const item: KnowledgePackage = {
      id: randomUUID(),
      code: data.code,
      name: data.name,
      description: typeof data.description === 'string' ? data.description : null,
      owner: data.owner,
      status: typeof data.status === 'string' ? data.status : 'DRAFT',
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : true,
      businessSceneId: readConnectId(data.businessScene) ?? relationIds.businessSceneId,
      businessStageId: readConnectId(data.businessStage) ?? relationIds.businessStageId,
      productId: readConnectId(data.product) ?? relationIds.productId,
      materialTypeId: readConnectId(data.materialType) ?? relationIds.materialTypeId,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return this.cloneKnowledgePackage(item)
  }

  async updateWithVersion(id: string, version: number, data: Prisma.KnowledgePackageUpdateInput): Promise<number> {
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
      owner: typeof data.owner === 'string' ? data.owner : current.owner,
      status: typeof data.status === 'string' ? data.status : current.status,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : current.sortOrder,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : current.isEnabled,
      businessSceneId: readConnectId(data.businessScene) ?? current.businessSceneId,
      businessStageId: readConnectId(data.businessStage) ?? current.businessStageId,
      productId: readConnectId(data.product) ?? current.productId,
      materialTypeId: readConnectId(data.materialType) ?? current.materialTypeId,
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

  private filterItems(where: Prisma.KnowledgePackageWhereInput): KnowledgePackage[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.businessSceneId || item.businessSceneId === where.businessSceneId)
      .filter((item) => !where.businessStageId || item.businessStageId === where.businessStageId)
      .filter((item) => !where.productId || item.productId === where.productId)
      .filter((item) => !where.materialTypeId || item.materialTypeId === where.materialTypeId)
      .filter((item) => !where.status || item.status === where.status)
      .filter((item) => where.isEnabled === undefined || item.isEnabled === where.isEnabled)
      .filter((item) => {
        if (!keyword) {
          return true
        }

        return [item.code, item.name, item.description ?? ''].some((value) => value.toLowerCase().includes(keyword))
      })
  }

  private extractKeyword(where: Prisma.KnowledgePackageWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { code?: { contains?: string } }

      return typeof candidate.code?.contains === 'string'
    }) as { code?: { contains?: string } } | undefined

    return firstContains?.code?.contains?.toLowerCase()
  }

  private activeItems(): KnowledgePackage[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private cloneKnowledgePackage(item: KnowledgePackage): KnowledgePackage {
    return {
      ...item,
      createdAt: new Date(item.createdAt),
      updatedAt: new Date(item.updatedAt),
      deletedAt: item.deletedAt ? new Date(item.deletedAt) : null,
    }
  }

  private compareValues(left: string | number | boolean | Date | null, right: string | number | boolean | Date | null): number {
    if (left instanceof Date && right instanceof Date) {
      return left.getTime() - right.getTime()
    }

    return String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN')
  }

  private createBusinessScene(id: string): BusinessScene {
    return this.createDictionary(id, 'scene') as BusinessScene
  }

  private createBusinessStage(id: string): BusinessStage {
    return this.createDictionary(id, 'stage') as BusinessStage
  }

  private createMaterialType(id: string): MaterialType {
    return this.createDictionary(id, 'material-type') as MaterialType
  }

  private createProduct(id: string): Product {
    return {
      ...this.createDictionary(id, 'product'),
      category: 'AI',
    } as Product
  }

  private createBusinessSceneSummary(id: string) {
    return this.createSummary(id, 'scene')
  }

  private createBusinessStageSummary(id: string) {
    return this.createSummary(id, 'stage')
  }

  private createMaterialTypeSummary(id: string) {
    return this.createSummary(id, 'material-type')
  }

  private createProductSummary(id: string) {
    return {
      ...this.createSummary(id, 'product'),
      category: 'AI',
    }
  }

  private createSummary(id: string, code: string) {
    return {
      id,
      code,
      name: code,
    }
  }

  private createDictionary(id: string, code: string) {
    return {
      id,
      code,
      name: code,
      description: null,
      sortOrder: 0,
      isEnabled: true,
      createdAt: new Date('2026-07-15T00:00:00.000Z'),
      updatedAt: new Date('2026-07-15T00:00:00.000Z'),
      deletedAt: null,
      version: 1,
    }
  }
}

describe('KnowledgePackage API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(KnowledgePackageRepository)
      .useClass(InMemoryKnowledgePackageRepository)
      .overrideProvider(DatabaseService)
      .useClass(FakeDatabaseService)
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

  it('creates, filters, reads, updates and soft deletes a knowledge package', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/knowledge-packages')
      .send({
        code: 'qianfan-solution-package',
        name: '千帆方案知识包',
        description: '千帆方案材料集合',
        owner: '解决方案组',
        status: 'DRAFT',
        sortOrder: 10,
        isEnabled: true,
        ...relationIds,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.data.id).toBeDefined()
    expect(createResponse.body.data.version).toBe(1)

    const id = createResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app)
      .get(
        `/api/v1/knowledge-packages?page=1&pageSize=20&keyword=千帆&status=DRAFT&businessSceneId=${relationIds.businessSceneId}&businessStageId=${relationIds.businessStageId}&productId=${relationIds.productId}&materialTypeId=${relationIds.materialTypeId}&isEnabled=true&sortBy=sortOrder&sortOrder=asc`,
      )
      .expect(200)

    expect(listResponse.body.success).toBe(true)
    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/knowledge-packages/${id}`).expect(200)

    expect(detailResponse.body.data.code).toBe('qianfan-solution-package')
    expect(detailResponse.body.data.businessScene).toMatchObject({
      id: relationIds.businessSceneId,
      code: 'scene',
      name: 'scene',
    })
    expect(detailResponse.body.data.product).toMatchObject({
      id: relationIds.productId,
      code: 'product',
      name: 'product',
      category: 'AI',
    })
    expect(detailResponse.body.data.files).toEqual([])
    expect(detailResponse.body.data.fileCount).toBe(0)

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/knowledge-packages/${id}`)
      .send({
        status: 'ACTIVE',
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.status).toBe('ACTIVE')
    expect(updateResponse.body.data.version).toBe(2)
    expect(updateResponse.body.data.code).toBe('qianfan-solution-package')

    const codeUpdateResponse = await authenticatedRequest(app)
      .put(`/api/v1/knowledge-packages/${id}`)
      .send({
        code: 'new-package-code',
        name: '尝试修改 Code',
        version: 2,
      })
      .expect(400)

    expect(codeUpdateResponse.body.success).toBe(false)
    expect(codeUpdateResponse.body.code).toBe('VALIDATION_ERROR')

    const afterRejectedCodeUpdate = await authenticatedRequest(app).get(`/api/v1/knowledge-packages/${id}`).expect(200)

    expect(afterRejectedCodeUpdate.body.data.code).toBe('qianfan-solution-package')
    expect(afterRejectedCodeUpdate.body.data.name).toBe('千帆方案知识包')
    expect(afterRejectedCodeUpdate.body.data.version).toBe(2)

    await authenticatedRequest(app)
      .put(`/api/v1/knowledge-packages/${id}`)
      .send({
        status: 'ARCHIVED',
        version: 1,
      })
      .expect(409)

    await authenticatedRequest(app).delete(`/api/v1/knowledge-packages/${id}?version=1`).expect(409)

    await authenticatedRequest(app).delete(`/api/v1/knowledge-packages/${id}?version=2`).expect(204)

    await authenticatedRequest(app).get(`/api/v1/knowledge-packages/${id}`).expect(404)

    await authenticatedRequest(app).delete(`/api/v1/knowledge-packages/${id}?version=2`).expect(404)
  })

  it('returns not found when relation does not exist', async () => {
    const response = await authenticatedRequest(app)
      .post('/api/v1/knowledge-packages')
      .send({
        code: 'missing-relation-package',
        name: '缺失关联知识包',
        owner: '解决方案组',
        status: 'DRAFT',
        sortOrder: 10,
        isEnabled: true,
        ...relationIds,
        productId: '7ae9135d-9a86-4aa4-8320-3d1ab067ccf7',
      })
      .expect(404)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('NOT_FOUND')
  })

  it('validates create payloads with the global validation pipeline', async () => {
    const response = await authenticatedRequest(app)
      .post('/api/v1/knowledge-packages')
      .send({
        code: '知识包编码',
        name: '',
        status: 'UNKNOWN',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })
})
