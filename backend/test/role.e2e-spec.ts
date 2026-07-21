import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Prisma, Role } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { RoleRepository } from '../src/modules/role/role.repository'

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

type RoleOrderField = 'code' | 'name' | 'roleType' | 'isSystem' | 'sortOrder' | 'createdAt' | 'updatedAt'

class InMemoryRoleRepository {
  private readonly items: Role[] = [this.createSystemRole()]

  async count(where: Prisma.RoleWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.RoleWhereInput
    orderBy: Prisma.RoleOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<Role[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [RoleOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<Role | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findByCode(code: string): Promise<Role | null> {
    return this.items.find((item) => item.code === code) ?? null
  }

  async create(data: Prisma.RoleCreateInput): Promise<Role> {
    const now = new Date()
    const item: Role = {
      id: randomUUID(),
      code: data.code,
      name: data.name,
      description: typeof data.description === 'string' ? data.description : null,
      roleType: data.roleType ?? 'CUSTOM',
      isSystem: typeof data.isSystem === 'boolean' ? data.isSystem : false,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : true,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return item
  }

  async updateWithVersion(id: string, version: number, data: Prisma.RoleUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      name: typeof data.name === 'string' ? data.name : current.name,
      description: typeof data.description === 'string' || data.description === null ? data.description : current.description,
      roleType: typeof data.roleType === 'string' ? data.roleType : current.roleType,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : current.isEnabled,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : current.sortOrder,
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

  private filterItems(where: Prisma.RoleWhereInput): Role[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.roleType || item.roleType === where.roleType)
      .filter((item) => where.isSystem === undefined || item.isSystem === where.isSystem)
      .filter((item) => where.isEnabled === undefined || item.isEnabled === where.isEnabled)
      .filter((item) => {
        if (!keyword) {
          return true
        }

        return [item.code, item.name, item.description ?? ''].some((value) => value.toLowerCase().includes(keyword))
      })
  }

  private extractKeyword(where: Prisma.RoleWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { code?: { contains?: string } }

      return typeof candidate.code?.contains === 'string'
    }) as { code?: { contains?: string } } | undefined

    return firstContains?.code?.contains?.toLowerCase()
  }

  private activeItems(): Role[] {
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

  private createSystemRole(): Role {
    const now = new Date('2026-07-15T00:00:00.000Z')

    return {
      id: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
      code: 'admin',
      name: '系统管理员',
      description: '平台内置系统角色',
      roleType: 'SYSTEM',
      isSystem: true,
      isEnabled: true,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }
  }
}

describe('Role API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RoleRepository)
      .useClass(InMemoryRoleRepository)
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

  it('creates CUSTOM and BUSINESS roles, lists, reads, updates and deletes a normal role', async () => {
    const customResponse = await authenticatedRequest(app)
      .post('/api/v1/roles')
      .set('x-request-id', 'stage-18-role-request')
      .send({
        code: ' Viewer ',
        name: '只读用户',
        roleType: 'CUSTOM',
        sortOrder: 10,
      })
      .expect(201)

    expect(customResponse.body.success).toBe(true)
    expect(customResponse.body.requestId).toBe('stage-18-role-request')
    expect(customResponse.header['x-request-id']).toBe(customResponse.body.requestId)
    expect(customResponse.body.data.code).toBe('viewer')
    expect(customResponse.body.data.isSystem).toBe(false)

    const roleId = customResponse.body.data.id as string

    await authenticatedRequest(app)
      .post('/api/v1/roles')
      .send({
        code: 'maintainer',
        name: '资料维护人员',
        roleType: 'BUSINESS',
      })
      .expect(201)

    const listResponse = await authenticatedRequest(app)
      .get('/api/v1/roles?page=1&pageSize=20&keyword=只读&roleType=CUSTOM&isSystem=false&isEnabled=true&sortBy=code&sortOrder=asc')
      .expect(200)

    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/roles/${roleId}`).expect(200)

    expect(detailResponse.body.data.name).toBe('只读用户')

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/roles/${roleId}`)
      .send({
        name: '业务维护人员',
        roleType: 'BUSINESS',
        isEnabled: false,
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.roleType).toBe('BUSINESS')
    expect(updateResponse.body.data.isEnabled).toBe(false)
    expect(updateResponse.body.data.version).toBe(2)

    await authenticatedRequest(app)
      .put(`/api/v1/roles/${roleId}`)
      .send({
        name: '旧版本',
        version: 1,
      })
      .expect(409)

    await authenticatedRequest(app).delete(`/api/v1/roles/${roleId}?version=2`).expect(204)
    await authenticatedRequest(app).get(`/api/v1/roles/${roleId}`).expect(404)
  })

  it('rejects system role creation, duplicate code and invalid payloads', async () => {
    await authenticatedRequest(app)
      .post('/api/v1/roles')
      .send({
        code: 'admin',
        name: '系统管理员',
        roleType: 'SYSTEM',
      })
      .expect(400)

    await authenticatedRequest(app)
      .post('/api/v1/roles')
      .send({
        code: 'custom-system',
        name: '伪系统角色',
        isSystem: true,
      })
      .expect(400)

    await authenticatedRequest(app)
      .post('/api/v1/roles')
      .send({
        code: 'duplicate-role',
        name: '重复角色',
      })
      .expect(201)

    await authenticatedRequest(app)
      .post('/api/v1/roles')
      .send({
        code: 'DUPLICATE-ROLE',
        name: '重复角色2',
      })
      .expect(409)

    const response = await authenticatedRequest(app)
      .post('/api/v1/roles')
      .send({
        code: 'invalid code',
        name: '',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })

  it('protects system roles from roleType changes, disable and delete while allowing safe fields', async () => {
    const systemRoleId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/roles/${systemRoleId}`)
      .send({
        name: '超级管理员',
        description: '更新后的内置角色说明',
        sortOrder: 1,
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.name).toBe('超级管理员')
    expect(updateResponse.body.data.version).toBe(2)

    await authenticatedRequest(app)
      .put(`/api/v1/roles/${systemRoleId}`)
      .send({
        roleType: 'CUSTOM',
        version: 2,
      })
      .expect(409)

    await authenticatedRequest(app)
      .put(`/api/v1/roles/${systemRoleId}`)
      .send({
        isEnabled: false,
        version: 2,
      })
      .expect(409)

    await authenticatedRequest(app).delete(`/api/v1/roles/${systemRoleId}?version=2`).expect(409)
  })

  it('validates invalid uuid and rejects code or isSystem updates', async () => {
    await authenticatedRequest(app).get('/api/v1/roles/not-a-uuid').expect(400)

    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/roles')
      .send({
        code: 'update-guard',
        name: '更新保护',
      })
      .expect(201)

    await authenticatedRequest(app)
      .put(`/api/v1/roles/${createResponse.body.data.id}`)
      .send({
        code: 'new-code',
        version: 1,
      })
      .expect(400)

    await authenticatedRequest(app)
      .put(`/api/v1/roles/${createResponse.body.data.id}`)
      .send({
        isSystem: true,
        version: 1,
      })
      .expect(400)
  })
})
