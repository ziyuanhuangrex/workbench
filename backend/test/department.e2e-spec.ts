import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Department, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { DatabaseService } from '../src/infrastructure/database/database.service'
import { DepartmentRepository } from '../src/modules/department/department.repository'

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

type DepartmentOrderField = 'code' | 'name' | 'level' | 'sortOrder' | 'createdAt' | 'updatedAt'

class InMemoryDepartmentRepository {
  private readonly items: Department[] = []

  async count(where: Prisma.DepartmentWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.DepartmentWhereInput
    orderBy: Prisma.DepartmentOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<Department[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [DepartmentOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<Department | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findByCode(code: string): Promise<Department | null> {
    return this.items.find((item) => item.code === code) ?? null
  }

  async findActiveChildren(parentId: string): Promise<Department[]> {
    return this.activeItems().filter((item) => item.parentId === parentId)
  }

  async findActiveDescendantsByPath(pathPrefix: string, selfId: string): Promise<Department[]> {
    return this.activeItems()
      .filter((item) => item.id !== selfId && item.path.startsWith(`${pathPrefix}/`))
      .sort((left, right) => left.level - right.level)
  }

  async create(data: Prisma.DepartmentCreateInput): Promise<Department> {
    const now = new Date()
    const parentId = this.readConnectId(data.parent)
    const item: Department = {
      id: typeof data.id === 'string' ? data.id : randomUUID(),
      code: data.code,
      name: data.name,
      description: typeof data.description === 'string' ? data.description : null,
      parentId: parentId ?? null,
      path: data.path,
      level: data.level,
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

  async updateWithVersion(id: string, version: number, data: Prisma.DepartmentUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      name: typeof data.name === 'string' ? data.name : current.name,
      description: typeof data.description === 'string' || data.description === null ? data.description : current.description,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : current.sortOrder,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : current.isEnabled,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  async updateHierarchyWithVersion(
    id: string,
    version: number,
    data: Pick<Prisma.DepartmentUncheckedUpdateManyInput, 'parentId' | 'path' | 'level'>,
  ): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      parentId: typeof data.parentId === 'string' || data.parentId === null ? data.parentId : current.parentId,
      path: typeof data.path === 'string' ? data.path : current.path,
      level: typeof data.level === 'number' ? data.level : current.level,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  async updateDescendantHierarchy(id: string, data: Pick<Prisma.DepartmentUncheckedUpdateInput, 'path' | 'level'>): Promise<void> {
    const index = this.items.findIndex((item) => item.id === id && item.deletedAt === null)

    if (index < 0) {
      return
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      path: typeof data.path === 'string' ? data.path : current.path,
      level: typeof data.level === 'number' ? data.level : current.level,
      updatedAt: new Date(),
    }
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

  async findTreeCandidates(where: Prisma.DepartmentWhereInput): Promise<Department[]> {
    return this.filterItems(where).sort((left, right) => {
      const sortOrderCompare = left.sortOrder - right.sortOrder

      return sortOrderCompare === 0 ? left.name.localeCompare(right.name, 'zh-CN') : sortOrderCompare
    })
  }

  private filterItems(where: Prisma.DepartmentWhereInput): Department[] {
    const keyword = this.extractKeyword(where)
    const rootId = this.extractRootId(where)
    const rootPathPrefix = this.extractRootPathPrefix(where)

    return this.activeItems()
      .filter((item) => !where.parentId || item.parentId === where.parentId)
      .filter((item) => where.level === undefined || item.level === where.level)
      .filter((item) => where.isEnabled === undefined || item.isEnabled === where.isEnabled)
      .filter((item) => !rootId || item.id === rootId || item.path.startsWith(rootPathPrefix ?? ''))
      .filter((item) => {
        if (!keyword) {
          return true
        }

        return [item.code, item.name, item.description ?? ''].some((value) => value.toLowerCase().includes(keyword))
      })
  }

  private extractKeyword(where: Prisma.DepartmentWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { code?: { contains?: string } }

      return typeof candidate.code?.contains === 'string'
    }) as { code?: { contains?: string } } | undefined

    return firstContains?.code?.contains?.toLowerCase()
  }

  private extractRootId(where: Prisma.DepartmentWhereInput): string | undefined {
    const firstId = where.OR?.find((condition) => typeof (condition as { id?: string }).id === 'string') as
      | { id?: string }
      | undefined

    return firstId?.id
  }

  private extractRootPathPrefix(where: Prisma.DepartmentWhereInput): string | undefined {
    const pathCondition = where.OR?.find((condition) => {
      const candidate = condition as { path?: { startsWith?: string } }

      return typeof candidate.path?.startsWith === 'string'
    }) as { path?: { startsWith?: string } } | undefined

    return pathCondition?.path?.startsWith
  }

  private activeItems(): Department[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private compareValues(left: string | number | boolean | Date | null, right: string | number | boolean | Date | null): number {
    if (left instanceof Date && right instanceof Date) {
      return left.getTime() - right.getTime()
    }

    if (typeof left === 'number' && typeof right === 'number') {
      return left - right
    }

    return String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN')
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

describe('Department API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DepartmentRepository)
      .useClass(InMemoryDepartmentRepository)
      .overrideProvider(DatabaseService)
      .useValue({
        runInTransaction: async (operation: (transactionClient: object) => Promise<unknown>) => operation({ transaction: true }),
        checkHealth: async () => ({ status: 'skipped', message: 'e2e in-memory database' }),
      })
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

  it('creates root and child departments, lists, reads, updates, moves and soft deletes', async () => {
    const rootResponse = await authenticatedRequest(app)
      .post('/api/v1/departments')
      .set('x-request-id', 'stage-17-department-request')
      .send({
        code: 'rd',
        name: '研发域',
        sortOrder: 10,
      })
      .expect(201)

    expect(rootResponse.body.success).toBe(true)
    expect(rootResponse.body.requestId).toBe('stage-17-department-request')
    expect(rootResponse.header['x-request-id']).toBe(rootResponse.body.requestId)
    expect(rootResponse.body.data.level).toBe(1)

    const rootId = rootResponse.body.data.id as string

    const childResponse = await authenticatedRequest(app)
      .post('/api/v1/departments')
      .send({
        code: 'rd-platform',
        name: '平台组',
        parentId: rootId,
        sortOrder: 20,
      })
      .expect(201)

    expect(childResponse.body.data.parentId).toBe(rootId)
    expect(childResponse.body.data.level).toBe(2)

    const childId = childResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app)
      .get(`/api/v1/departments?page=1&pageSize=20&keyword=平台&parentId=${rootId}&level=2&sortBy=name&sortOrder=asc`)
      .expect(200)

    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const treeResponse = await authenticatedRequest(app).get('/api/v1/departments/tree').expect(200)

    expect(treeResponse.body.data).toHaveLength(1)
    expect(treeResponse.body.data[0].children).toHaveLength(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/departments/${childId}`).expect(200)

    expect(detailResponse.body.data.code).toBe('rd-platform')

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/departments/${childId}`)
      .send({
        name: '平台研发组',
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.name).toBe('平台研发组')
    expect(updateResponse.body.data.version).toBe(2)

    const moveResponse = await authenticatedRequest(app)
      .patch(`/api/v1/departments/${childId}/move`)
      .send({
        parentId: null,
        version: 2,
      })
      .expect(200)

    expect(moveResponse.body.data.parentId).toBeNull()
    expect(moveResponse.body.data.level).toBe(1)
    expect(moveResponse.body.data.version).toBe(3)

    await authenticatedRequest(app).delete(`/api/v1/departments/${childId}?version=3`).expect(204)
    await authenticatedRequest(app).get(`/api/v1/departments/${childId}`).expect(404)
  })

  it('rejects conflicts, missing parents, cycles, child delete and optimistic lock conflicts', async () => {
    const rootResponse = await authenticatedRequest(app)
      .post('/api/v1/departments')
      .send({
        code: 'sales',
        name: '销售域',
      })
      .expect(201)
    const rootId = rootResponse.body.data.id as string

    await authenticatedRequest(app)
      .post('/api/v1/departments')
      .send({
        code: 'sales',
        name: '重复销售域',
      })
      .expect(409)

    await authenticatedRequest(app)
      .post('/api/v1/departments')
      .send({
        code: 'missing-parent',
        name: '缺少父级',
        parentId: '73f945ad-8356-42f3-80e3-064e0c90db2f',
      })
      .expect(404)

    const childResponse = await authenticatedRequest(app)
      .post('/api/v1/departments')
      .send({
        code: 'sales-east',
        name: '华东销售',
        parentId: rootId,
      })
      .expect(201)
    const childId = childResponse.body.data.id as string

    await authenticatedRequest(app)
      .patch(`/api/v1/departments/${rootId}/move`)
      .send({
        parentId: childId,
        version: 1,
      })
      .expect(400)

    await authenticatedRequest(app).delete(`/api/v1/departments/${rootId}?version=1`).expect(409)

    await authenticatedRequest(app)
      .put(`/api/v1/departments/${childId}`)
      .send({
        name: '错误版本',
        version: 99,
      })
      .expect(409)
  })

  it('validates invalid uuid, payloads and rejects code or parent updates', async () => {
    await authenticatedRequest(app).get('/api/v1/departments/not-a-uuid').expect(400)

    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/departments')
      .send({
        code: 'invalid code',
        name: '',
      })
      .expect(400)

    expect(createResponse.body.success).toBe(false)
    expect(createResponse.body.code).toBe('VALIDATION_ERROR')
    expect(createResponse.body.stack).toBeUndefined()

    const rootResponse = await authenticatedRequest(app)
      .post('/api/v1/departments')
      .send({
        code: 'ops',
        name: '运营域',
      })
      .expect(201)

    await authenticatedRequest(app)
      .put(`/api/v1/departments/${rootResponse.body.data.id}`)
      .send({
        code: 'new-code',
        version: 1,
      })
      .expect(400)

    await authenticatedRequest(app)
      .put(`/api/v1/departments/${rootResponse.body.data.id}`)
      .send({
        parentId: null,
        version: 1,
      })
      .expect(400)
  })

  it('rejects hierarchy deeper than maximum depth', async () => {
    let parentId: string | undefined

    for (let index = 1; index <= 10; index += 1) {
      const response = await authenticatedRequest(app)
        .post('/api/v1/departments')
        .send({
          code: `depth-${index}`,
          name: `第${index}层`,
          parentId,
        })
        .expect(201)

      parentId = response.body.data.id as string
    }

    await authenticatedRequest(app)
      .post('/api/v1/departments')
      .send({
        code: 'depth-11',
        name: '第11层',
        parentId,
      })
      .expect(400)
  })
})
