import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Permission, Prisma, Role, RolePermission } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { DatabaseService } from '../src/infrastructure/database/database.service'
import { RolePermissionRecord, RolePermissionRepository } from '../src/modules/role-permission/role-permission.repository'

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

type RolePermissionOrderField = 'createdAt' | 'updatedAt'

const roleId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const disabledRoleId = 'd6ade508-5914-42b3-9f8e-912fb0e7eb14'
const permissionId = '30e75d33-6247-4cb6-8f8a-39df019ac435'
const batchPermissionId = '5504a376-ed77-4d5a-9552-9c0f02e830d1'
const disabledPermissionId = '999a1324-fc93-4b3f-a976-00b081a5d215'

class FakeDatabaseService {
  async onModuleInit(): Promise<void> {}

  async onModuleDestroy(): Promise<void> {}

  async runInTransaction<TResult>(operation: (transactionClient: Prisma.TransactionClient) => Promise<TResult>): Promise<TResult> {
    return operation({} as Prisma.TransactionClient)
  }
}

class InMemoryRolePermissionRepository {
  private readonly items: RolePermission[] = []

  async count(where: Prisma.RolePermissionWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.RolePermissionWhereInput
    orderBy: Prisma.RolePermissionOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<RolePermissionRecord[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [RolePermissionOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => (left[sortBy].getTime() - right[sortBy].getTime()) * multiplier)
      .slice(params.skip, params.skip + params.take)
      .map((item) => this.toRecord(item))
  }

  async findActiveById(id: string): Promise<RolePermission | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findActiveRecordById(id: string): Promise<RolePermissionRecord | null> {
    const item = this.activeItems().find((rolePermission) => rolePermission.id === id)

    return item ? this.toRecord(item) : null
  }

  async findRoleById(id: string): Promise<Role | null> {
    if (id === disabledRoleId) {
      return this.createRole({ id: disabledRoleId, isEnabled: false })
    }

    if (id !== roleId) {
      return null
    }

    return this.createRole()
  }

  async findPermissionById(id: string): Promise<Permission | null> {
    if (id === disabledPermissionId) {
      return this.createPermission({ id: disabledPermissionId, isEnabled: false })
    }

    if (id === batchPermissionId) {
      return this.createPermission({
        id: batchPermissionId,
        code: 'knowledge-package:update',
        name: '编辑知识包',
        action: 'update',
      })
    }

    if (id !== permissionId) {
      return null
    }

    return this.createPermission()
  }

  async findPermissionsByIds(ids: string[]): Promise<Permission[]> {
    return ids
      .map((id) => {
        if (id === permissionId || id === batchPermissionId) {
          return id === batchPermissionId
            ? this.createPermission({
                id: batchPermissionId,
                code: 'knowledge-package:update',
                name: '编辑知识包',
                action: 'update',
              })
            : this.createPermission()
        }
        if (id === disabledPermissionId) {
          return this.createPermission({ id: disabledPermissionId, isEnabled: false })
        }

        return null
      })
      .filter((item): item is Permission => item !== null)
  }

  async findActiveByRoleAndPermission(roleIdValue: string, permissionIdValue: string): Promise<RolePermissionRecord | null> {
    const item =
      this.activeItems().find(
        (rolePermission) => rolePermission.roleId === roleIdValue && rolePermission.permissionId === permissionIdValue,
      ) ?? null

    return item ? this.toRecord(item) : null
  }

  async findActiveByRoleAndPermissionIds(roleIdValue: string, permissionIds: string[]): Promise<RolePermissionRecord[]> {
    return this.activeItems()
      .filter((rolePermission) => rolePermission.roleId === roleIdValue && permissionIds.includes(rolePermission.permissionId))
      .map((item) => this.toRecord(item))
  }

  async findAnyByRoleAndPermission(roleIdValue: string, permissionIdValue: string): Promise<RolePermissionRecord | null> {
    const item =
      this.items
        .filter((rolePermission) => rolePermission.roleId === roleIdValue && rolePermission.permissionId === permissionIdValue)
        .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime())[0] ?? null

    return item ? this.toRecord(item) : null
  }

  async create(data: Prisma.RolePermissionCreateInput): Promise<RolePermissionRecord> {
    const roleIdValue = this.readConnectId(data.role) ?? roleId
    const permissionIdValue = this.readConnectId(data.permission) ?? permissionId
    const duplicate = this.activeItems().find(
      (item) => item.roleId === roleIdValue && item.permissionId === permissionIdValue,
    )

    if (duplicate) {
      throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'e2e-test',
        meta: {
          target: ['roleId', 'permissionId'],
        },
      })
    }

    const now = new Date()
    const item: RolePermission = {
      id: randomUUID(),
      roleId: roleIdValue,
      permissionId: permissionIdValue,
      grantedBy: data.grantedBy,
      note: typeof data.note === 'string' ? data.note : null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return this.toRecord(item)
  }

  async restore(id: string, data: Pick<Prisma.RolePermissionUpdateInput, 'grantedBy' | 'note'>): Promise<RolePermissionRecord> {
    const index = this.items.findIndex((item) => item.id === id)

    if (index < 0) {
      throw new Error('Role permission not found')
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      grantedBy: String(data.grantedBy ?? current.grantedBy),
      note: typeof data.note === 'string' ? data.note : null,
      deletedAt: null,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return this.toRecord(this.items[index])
  }

  async updateWithVersion(id: string, version: number, data: Prisma.RolePermissionUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      note: data.note === undefined ? current.note : typeof data.note === 'string' ? data.note : null,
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

  async softDeleteByIds(ids: string[]): Promise<number> {
    let count = 0

    for (const id of ids) {
      const index = this.items.findIndex((item) => item.id === id && item.deletedAt === null)

      if (index >= 0) {
        const current = this.items[index]
        this.items[index] = {
          ...current,
          deletedAt: new Date(),
          updatedAt: new Date(),
          version: current.version + 1,
        }
        count += 1
      }
    }

    return count
  }

  private filterItems(where: Prisma.RolePermissionWhereInput): RolePermission[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.roleId || item.roleId === where.roleId)
      .filter((item) => !where.permissionId || item.permissionId === where.permissionId)
      .filter((item) => {
        if (!keyword) {
          return true
        }

        const role = this.createRole()
        const permission = this.createPermission()

        return [role.code, role.name, permission.code, permission.name, item.note ?? ''].some((value) =>
          value.toLowerCase().includes(keyword),
        )
      })
  }

  private activeItems(): RolePermission[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private extractKeyword(where: Prisma.RolePermissionWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { role?: { code?: { contains?: string } } }

      return typeof candidate.role?.code?.contains === 'string'
    }) as { role?: { code?: { contains?: string } } } | undefined

    return firstContains?.role?.code?.contains?.toLowerCase()
  }

  private toRecord(item: RolePermission): RolePermissionRecord {
    return {
      ...item,
      role: {
        id: roleId,
        code: 'solution-admin',
        name: '解决方案管理员',
        roleType: 'CUSTOM',
        isSystem: false,
        isEnabled: true,
      },
      permission: {
        id: item.permissionId,
        code: item.permissionId === batchPermissionId ? 'knowledge-package:update' : 'knowledge-package:view',
        name: item.permissionId === batchPermissionId ? '编辑知识包' : '查看知识包',
        module: 'knowledge-package',
        action: item.permissionId === batchPermissionId ? 'update' : 'view',
        scope: 'GLOBAL',
        permissionType: 'API',
        isSystem: false,
        isEnabled: true,
      },
    }
  }

  private createRole(overrides: Partial<Role> = {}): Role {
    const now = new Date('2026-07-16T00:00:00.000Z')

    return {
      id: roleId,
      code: 'solution-admin',
      name: '解决方案管理员',
      description: null,
      roleType: 'CUSTOM',
      isSystem: false,
      isEnabled: true,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
      ...overrides,
    }
  }

  private createPermission(overrides: Partial<Permission> = {}): Permission {
    const now = new Date('2026-07-16T00:00:00.000Z')

    return {
      id: permissionId,
      code: 'knowledge-package:view',
      name: '查看知识包',
      description: null,
      module: 'knowledge-package',
      action: 'view',
      scope: 'GLOBAL',
      permissionType: 'API',
      isSystem: false,
      isEnabled: true,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
      ...overrides,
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

describe('RolePermission API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RolePermissionRepository)
      .useClass(InMemoryRolePermissionRepository)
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

  it('grants, lists, updates and revokes a role permission', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/role-permissions')
      .set('x-request-id', 'stage-20-role-permission-request')
      .send({
        roleId,
        permissionId,
        grantedBy: ' admin-001 ',
        note: '默认授权',
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.data.roleId).toBe(roleId)
    expect(createResponse.body.data.permissionId).toBe(permissionId)

    const relationId = createResponse.body.data.id as string

    const duplicateResponse = await authenticatedRequest(app)
      .post('/api/v1/role-permissions')
      .send({
        roleId,
        permissionId,
        grantedBy: 'admin-001',
      })
      .expect(201)

    expect(duplicateResponse.body.data.id).toBe(relationId)

    await authenticatedRequest(app).get(`/api/v1/role-permissions/${relationId}`).expect(200)
    await authenticatedRequest(app).get(`/api/v1/role-permissions/roles/${roleId}/permissions`).expect(200)
    await authenticatedRequest(app).get(`/api/v1/role-permissions/permissions/${permissionId}/roles`).expect(200)

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/role-permissions/${relationId}`)
      .send({
        note: '',
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.note).toBeNull()

    await authenticatedRequest(app).delete(`/api/v1/role-permissions/${relationId}?version=2`).expect(204)
  })

  it('rejects disabled role and disabled permission with conflict', async () => {
    const disabledRoleResponse = await authenticatedRequest(app)
      .post('/api/v1/role-permissions')
      .send({
        roleId: disabledRoleId,
        permissionId,
        grantedBy: 'admin-001',
      })
      .expect(409)

    expect(disabledRoleResponse.body.code).toBe('CONFLICT')
    expect(disabledRoleResponse.body.message).toBe('Role is disabled')

    const disabledPermissionResponse = await authenticatedRequest(app)
      .post('/api/v1/role-permissions')
      .send({
        roleId,
        permissionId: disabledPermissionId,
        grantedBy: 'admin-001',
      })
      .expect(409)

    expect(disabledPermissionResponse.body.code).toBe('CONFLICT')
    expect(disabledPermissionResponse.body.message).toBe('Permission is disabled')
  })

  it('fails whole batch grant when one permission is disabled', async () => {
    const response = await authenticatedRequest(app)
      .post('/api/v1/role-permissions/batch-grant')
      .send({
        roleId,
        permissionIds: [permissionId, disabledPermissionId],
        grantedBy: 'admin-001',
      })
      .expect(409)

    expect(response.body.message).toBe('Permission is disabled')
  })

  it('batch grants and batch revokes role permissions', async () => {
    const batchResponse = await authenticatedRequest(app)
      .post('/api/v1/role-permissions/batch-grant')
      .send({
        roleId,
        permissionIds: [batchPermissionId],
        grantedBy: 'admin-001',
      })
      .expect(201)

    expect(batchResponse.body.data.items).toHaveLength(1)
    expect(batchResponse.body.data.createdCount).toBe(1)
    expect(batchResponse.body.data.existingCount).toBe(0)
    expect(batchResponse.body.data.restoredCount).toBe(0)

    const item = batchResponse.body.data.items[0]
    expect(item.permissionId).toBe(batchPermissionId)

    const idempotentResponse = await authenticatedRequest(app)
      .post('/api/v1/role-permissions/batch-grant')
      .send({
        roleId,
        permissionIds: [batchPermissionId],
        grantedBy: 'admin-001',
      })
      .expect(201)

    expect(idempotentResponse.body.data.items).toHaveLength(1)
    expect(idempotentResponse.body.data.items[0].id).toBe(item.id)
    expect(idempotentResponse.body.data.createdCount).toBe(0)
    expect(idempotentResponse.body.data.existingCount).toBe(1)
    expect(idempotentResponse.body.data.restoredCount).toBe(0)

    const revokeResponse = await authenticatedRequest(app)
      .post('/api/v1/role-permissions/batch-revoke')
      .send({
        roleId,
        permissionIds: [batchPermissionId, disabledPermissionId],
      })
      .expect(201)

    expect(revokeResponse.body.data.requestedCount).toBe(2)
    expect(revokeResponse.body.data.revokedCount).toBe(1)
    expect(revokeResponse.body.data.notAssignedCount).toBe(1)

    await authenticatedRequest(app).get(`/api/v1/role-permissions/${item.id}`).expect(404)

    const idempotentRevokeResponse = await authenticatedRequest(app)
      .post('/api/v1/role-permissions/batch-revoke')
      .send({
        roleId,
        permissionIds: [batchPermissionId],
      })
      .expect(201)

    expect(idempotentRevokeResponse.body.data.requestedCount).toBe(1)
    expect(idempotentRevokeResponse.body.data.revokedCount).toBe(0)
    expect(idempotentRevokeResponse.body.data.notAssignedCount).toBe(1)
  })
})
