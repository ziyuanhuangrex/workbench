import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Prisma, Role, User, UserRole } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { DatabaseService } from '../src/infrastructure/database/database.service'
import { UserRoleRecord, UserRoleRepository } from '../src/modules/user-role/user-role.repository'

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

const userId = '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a'
const disabledUserId = 'ca57b3f6-2edb-4100-88f5-06efc2a86ee1'
const lockedUserId = 'f84433d7-1bf2-4437-8c2e-8cfb0c9fcf5d'
const roleId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const disabledRoleId = 'b72141b8-b148-4dd2-8703-4ca49ff857d7'
const secondRoleId = 'fb284d6a-d4a6-4370-a973-90ba95feb83b'
const missingId = '93fa1757-780a-4c07-9e26-4a05586b2d4c'
const departmentId = '7a4f8ceb-cb1f-42c6-92c8-a813b29afb8c'

class InMemoryUserRoleRepository {
  private readonly users: User[] = [
    this.createUser({ id: userId, username: 'alice', status: 'ACTIVE' }),
    this.createUser({ id: disabledUserId, username: 'disabled', status: 'DISABLED' }),
    this.createUser({ id: lockedUserId, username: 'locked', status: 'LOCKED' }),
  ]

  private readonly roles: Role[] = [
    this.createRole({ id: roleId, code: 'solution-admin', isEnabled: true }),
    this.createRole({ id: secondRoleId, code: 'viewer', isEnabled: true }),
    this.createRole({ id: disabledRoleId, code: 'disabled-role', isEnabled: false }),
  ]

  private readonly items: UserRole[] = []

  async count(where: Prisma.UserRoleWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.UserRoleWhereInput
    orderBy: Prisma.UserRoleOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<UserRoleRecord[]> {
    return this.filterItems(params.where)
      .slice(params.skip, params.skip + params.take)
      .map((item) => this.toRecord(item))
  }

  async findActiveById(id: string): Promise<UserRole | null> {
    return this.items.find((item) => item.id === id && item.deletedAt === null) ?? null
  }

  async findActiveRecordById(id: string): Promise<UserRoleRecord | null> {
    const item = this.items.find((candidate) => candidate.id === id && candidate.deletedAt === null)

    if (!item || !this.findUser(item.userId) || !this.findRole(item.roleId)) {
      return null
    }

    return this.toRecord(item)
  }

  async findUserById(id: string): Promise<User | null> {
    return this.findUser(id)
  }

  async findRoleById(id: string): Promise<Role | null> {
    return this.findRole(id)
  }

  async findRolesByIds(ids: string[]): Promise<Role[]> {
    return this.roles.filter((role) => ids.includes(role.id) && role.deletedAt === null)
  }

  async findActiveByUserAndRoleIds(userIdValue: string, roleIds: string[]): Promise<UserRoleRecord[]> {
    return this.items
      .filter((item) => item.userId === userIdValue && roleIds.includes(item.roleId) && item.deletedAt === null)
      .map((item) => this.toRecord(item))
  }

  async findRelationsByUserAndRoleIds(userIdValue: string, roleIds: string[]): Promise<UserRoleRecord[]> {
    return this.items
      .filter((item) => item.userId === userIdValue && roleIds.includes(item.roleId))
      .map((item) => this.toRecord(item))
  }

  async findActiveByUserAndRole(userIdValue: string, roleIdValue: string): Promise<UserRoleRecord | null> {
    const item = this.items.find(
      (candidate) => candidate.userId === userIdValue && candidate.roleId === roleIdValue && candidate.deletedAt === null,
    )

    return item ? this.toRecord(item) : null
  }

  async findAnyByUserAndRole(userIdValue: string, roleIdValue: string): Promise<UserRoleRecord | null> {
    const item = this.items.find((candidate) => candidate.userId === userIdValue && candidate.roleId === roleIdValue)

    return item ? this.toRecord(item) : null
  }

  async create(data: Prisma.UserRoleCreateInput): Promise<UserRoleRecord> {
    const now = new Date()
    const item: UserRole = {
      id: randomUUID(),
      userId: this.readConnectId(data.user),
      roleId: this.readConnectId(data.role),
      assignedBy: data.assignedBy,
      note: typeof data.note === 'string' ? data.note : null,
      expiresAt: data.expiresAt instanceof Date ? data.expiresAt : null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return this.toRecord(item)
  }

  async restore(
    id: string,
    data: Pick<Prisma.UserRoleUpdateInput, 'assignedBy' | 'note' | 'expiresAt'>,
  ): Promise<UserRoleRecord> {
    const item = this.items.find((candidate) => candidate.id === id)

    if (!item) {
      throw new Error('missing user role')
    }

    item.assignedBy = typeof data.assignedBy === 'string' ? data.assignedBy : item.assignedBy
    item.note = typeof data.note === 'string' ? data.note : null
    item.expiresAt = data.expiresAt instanceof Date ? data.expiresAt : null
    item.deletedAt = null
    item.updatedAt = new Date()
    item.version += 1

    return this.toRecord(item)
  }

  async updateWithVersion(id: string, version: number, data: Prisma.UserRoleUpdateInput): Promise<number> {
    const item = this.items.find((candidate) => candidate.id === id && candidate.version === version && candidate.deletedAt === null)

    if (!item) {
      return 0
    }

    item.note = data.note === undefined ? item.note : typeof data.note === 'string' ? data.note : null
    item.expiresAt = data.expiresAt === undefined ? item.expiresAt : data.expiresAt instanceof Date ? data.expiresAt : null
    item.updatedAt = new Date()
    item.version += 1

    return 1
  }

  async softDeleteWithVersion(id: string, version: number): Promise<number> {
    const item = this.items.find((candidate) => candidate.id === id && candidate.version === version && candidate.deletedAt === null)

    if (!item) {
      return 0
    }

    item.deletedAt = new Date()
    item.updatedAt = new Date()
    item.version += 1

    return 1
  }

  async softDeleteByIds(ids: string[]): Promise<number> {
    let count = 0
    for (const item of this.items) {
      if (ids.includes(item.id) && item.deletedAt === null) {
        item.deletedAt = new Date()
        item.updatedAt = new Date()
        item.version += 1
        count += 1
      }
    }

    return count
  }

  async findCurrentRolesByUserId(userIdValue: string, now: Date): Promise<UserRoleRecord[]> {
    return this.items
      .filter((item) => item.userId === userIdValue && item.deletedAt === null)
      .filter((item) => item.expiresAt === null || item.expiresAt > now)
      .filter((item) => this.findUser(item.userId)?.status === 'ACTIVE')
      .filter((item) => this.findRole(item.roleId)?.isEnabled === true)
      .map((item) => this.toRecord(item))
  }

  async findCurrentUsersByRoleId(roleIdValue: string, now: Date): Promise<UserRoleRecord[]> {
    return this.items
      .filter((item) => item.roleId === roleIdValue && item.deletedAt === null)
      .filter((item) => item.expiresAt === null || item.expiresAt > now)
      .filter((item) => this.findUser(item.userId)?.status === 'ACTIVE')
      .filter((item) => this.findRole(item.roleId)?.isEnabled === true)
      .map((item) => this.toRecord(item))
  }

  private filterItems(where: Prisma.UserRoleWhereInput): UserRole[] {
    return this.items
      .filter((item) => item.deletedAt === null)
      .filter((item) => !where.userId || item.userId === where.userId)
      .filter((item) => !where.roleId || item.roleId === where.roleId)
  }

  private toRecord(item: UserRole): UserRoleRecord {
    const user = this.findUser(item.userId)
    const role = this.findRole(item.roleId)

    if (!user || !role) {
      throw new Error('relation target missing')
    }

    return {
      ...item,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        departmentId: user.departmentId,
        userType: user.userType,
        status: user.status,
        isSystem: user.isSystem,
        department: user.departmentId
          ? {
              id: user.departmentId,
              code: 'rd',
              name: '研发部',
            }
          : null,
      },
      role: {
        id: role.id,
        code: role.code,
        name: role.name,
        roleType: role.roleType,
        isSystem: role.isSystem,
        isEnabled: role.isEnabled,
      },
    }
  }

  private findUser(id: string): User | null {
    return this.users.find((user) => user.id === id && user.deletedAt === null) ?? null
  }

  private findRole(id: string): Role | null {
    return this.roles.find((role) => role.id === id && role.deletedAt === null) ?? null
  }

  private createUser(overrides: Partial<User>): User {
    const now = new Date()

    return {
      id: randomUUID(),
      externalId: null,
      username: 'user',
      displayName: 'User',
      email: null,
      phone: null,
      employeeNumber: null,
      departmentId,
      userType: 'INTERNAL',
      status: 'ACTIVE',
      isSystem: false,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
      ...overrides,
    }
  }

  private createRole(overrides: Partial<Role>): Role {
    const now = new Date()

    return {
      id: randomUUID(),
      code: 'role',
      name: 'Role',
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

  private readConnectId(value: Prisma.UserCreateNestedOneWithoutUserRolesInput | Prisma.RoleCreateNestedOneWithoutUserRolesInput): string {
    const connect = value.connect as { id?: string } | undefined

    if (!connect?.id) {
      throw new Error('connect id is required')
    }

    return connect.id
  }
}

describe('UserRole API e2e', () => {
  let app: INestApplication

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(UserRoleRepository)
      .useValue(new InMemoryUserRoleRepository())
      .overrideProvider(DatabaseService)
      .useValue({
        runInTransaction: <TResult>(operation: (client: Prisma.TransactionClient) => Promise<TResult>) =>
          operation({} as Prisma.TransactionClient),
        onModuleInit: jest.fn(),
        onModuleDestroy: jest.fn(),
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

  afterEach(async () => {
    await app.close()
  })

  it('assigns, lists, reads, updates, queries and revokes user roles', async () => {
    const assignResponse = await authenticatedRequest(app)
      .post('/api/v1/user-roles')
      .set('x-request-id', 'stage-22-user-role-request')
      .send({
        userId,
        roleId,
        assignedBy: 'admin-001',
        note: '默认角色',
      })
      .expect(201)

    expect(assignResponse.body.requestId).toBe('stage-22-user-role-request')
    expect(assignResponse.body.data).toMatchObject({
      userId,
      roleId,
      expired: false,
    })
    expect(assignResponse.body.data).not.toHaveProperty('permissions')
    expect(assignResponse.body.data).not.toHaveProperty('password')

    const userRoleId = assignResponse.body.data.id as string

    const repeatResponse = await authenticatedRequest(app)
      .post('/api/v1/user-roles')
      .send({ userId, roleId, assignedBy: 'admin-001' })
      .expect(201)
    expect(repeatResponse.body.data.id).toBe(userRoleId)

    await authenticatedRequest(app).get('/api/v1/user-roles').expect(200)
    await authenticatedRequest(app).get(`/api/v1/user-roles/${userRoleId}`).expect(200)
    await authenticatedRequest(app).get(`/api/v1/user-roles/users/${userId}/roles`).expect(200)
    await authenticatedRequest(app).get(`/api/v1/user-roles/roles/${roleId}/users`).expect(200)

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/user-roles/${userRoleId}`)
      .send({
        note: '更新备注',
        version: 1,
      })
      .expect(200)
    expect(updateResponse.body.data.note).toBe('更新备注')

    await authenticatedRequest(app)
      .delete(`/api/v1/user-roles/${userRoleId}`)
      .query({ version: updateResponse.body.data.version })
      .expect(204)

    const restoredResponse = await authenticatedRequest(app)
      .post('/api/v1/user-roles')
      .send({ userId, roleId, assignedBy: 'admin-002' })
      .expect(201)
    expect(restoredResponse.body.data.id).toBe(userRoleId)

    const batchAssignResponse = await authenticatedRequest(app)
      .post('/api/v1/user-roles/batch-assign')
      .send({ userId, roleIds: [roleId, secondRoleId, secondRoleId], assignedBy: 'admin-001' })
      .expect(201)
    expect(batchAssignResponse.body.data.requestedCount).toBe(2)

    const batchRevokeResponse = await authenticatedRequest(app)
      .post('/api/v1/user-roles/batch-revoke')
      .send({ userId, roleIds: [roleId, secondRoleId] })
      .expect(201)
    expect(batchRevokeResponse.body.data.revokedCount).toBeGreaterThan(0)
  })

  it('returns validation and business errors', async () => {
    await authenticatedRequest(app).post('/api/v1/user-roles').send({ userId: missingId, roleId, assignedBy: 'admin-001' }).expect(404)
    await authenticatedRequest(app).post('/api/v1/user-roles').send({ userId: disabledUserId, roleId, assignedBy: 'admin-001' }).expect(409)
    await authenticatedRequest(app).post('/api/v1/user-roles').send({ userId: lockedUserId, roleId, assignedBy: 'admin-001' }).expect(409)
    await authenticatedRequest(app).post('/api/v1/user-roles').send({ userId, roleId: missingId, assignedBy: 'admin-001' }).expect(404)
    await authenticatedRequest(app).post('/api/v1/user-roles').send({ userId, roleId: disabledRoleId, assignedBy: 'admin-001' }).expect(409)
    await authenticatedRequest(app)
      .post('/api/v1/user-roles')
      .send({ userId, roleId, assignedBy: 'admin-001', expiresAt: '2020-01-01T00:00:00.000Z' })
      .expect(400)
    await authenticatedRequest(app).get('/api/v1/user-roles/not-a-uuid').expect(400)
    await authenticatedRequest(app).post('/api/v1/user-roles').send({ userId, roleId, assignedBy: 'admin-001', extra: true }).expect(400)
  })
})
