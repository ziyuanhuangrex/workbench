import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Department, Prisma, User } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { UserRecord, UserRepository } from '../src/modules/user/user.repository'

type UserOrderField = 'username' | 'displayName' | 'email' | 'userType' | 'status' | 'createdAt' | 'updatedAt'

const departmentId = '30e75d33-6247-4cb6-8f8a-39df019ac435'
const missingDepartmentId = '93fa1757-780a-4c07-9e26-4a05586b2d4c'
const systemUserId = 'a4dd3b9f-a3ce-4fb5-b0fa-6dc3a47fe16d'

class InMemoryUserRepository {
  private readonly items: User[] = [
    this.createUser({
      id: systemUserId,
      username: 'system',
      displayName: '系统用户',
      userType: 'SERVICE',
      isSystem: true,
    }),
  ]

  async count(where: Prisma.UserWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.UserWhereInput
    orderBy: Prisma.UserOrderByWithRelationInput | Prisma.UserOrderByWithRelationInput[]
    skip: number
    take: number
  }): Promise<UserRecord[]> {
    const orderBy = Array.isArray(params.orderBy) ? params.orderBy[0] : params.orderBy
    const [sortBy, sortOrder] = Object.entries(orderBy)[0] as [UserOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => String(left[sortBy] ?? '').localeCompare(String(right[sortBy] ?? '')) * multiplier)
      .slice(params.skip, params.skip + params.take)
      .map((item) => this.toRecord(item))
  }

  async findActiveById(id: string): Promise<User | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findActiveRecordById(id: string): Promise<UserRecord | null> {
    const item = this.activeItems().find((user) => user.id === id)

    return item ? this.toRecord(item) : null
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.items.find((item) => item.username === username) ?? null
  }

  async findByExternalId(externalId: string): Promise<User | null> {
    return this.items.find((item) => item.externalId === externalId) ?? null
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.items.find((item) => item.email === email) ?? null
  }

  async findByEmployeeNumber(employeeNumber: string): Promise<User | null> {
    return this.items.find((item) => item.employeeNumber === employeeNumber) ?? null
  }

  async findActiveDepartmentById(id: string): Promise<Department | null> {
    return id === departmentId ? this.createDepartment() : null
  }

  async create(data: Prisma.UserCreateInput): Promise<UserRecord> {
    const now = new Date()
    const item: User = {
      id: randomUUID(),
      externalId: typeof data.externalId === 'string' ? data.externalId : null,
      username: data.username,
      displayName: data.displayName,
      email: typeof data.email === 'string' ? data.email : null,
      phone: typeof data.phone === 'string' ? data.phone : null,
      employeeNumber: typeof data.employeeNumber === 'string' ? data.employeeNumber : null,
      departmentId: this.readConnectId(data.department) ?? null,
      userType: typeof data.userType === 'string' ? data.userType : 'INTERNAL',
      status: typeof data.status === 'string' ? data.status : 'ACTIVE',
      isSystem: data.isSystem === true,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return this.toRecord(item)
  }

  async updateWithVersion(id: string, version: number, data: Prisma.UserUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      displayName: typeof data.displayName === 'string' ? data.displayName : current.displayName,
      email: data.email === undefined ? current.email : typeof data.email === 'string' ? data.email : null,
      phone: data.phone === undefined ? current.phone : typeof data.phone === 'string' ? data.phone : null,
      employeeNumber:
        data.employeeNumber === undefined ? current.employeeNumber : typeof data.employeeNumber === 'string' ? data.employeeNumber : null,
      userType: typeof data.userType === 'string' ? data.userType : current.userType,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  async updateDepartmentWithVersion(id: string, version: number, departmentIdValue: string | null): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      departmentId: departmentIdValue,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  async updateStatusWithVersion(id: string, version: number, status: string): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      status,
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

  private filterItems(where: Prisma.UserWhereInput): User[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.departmentId || item.departmentId === where.departmentId)
      .filter((item) => !where.userType || item.userType === where.userType)
      .filter((item) => !where.status || item.status === where.status)
      .filter((item) => where.isSystem === undefined || item.isSystem === where.isSystem)
      .filter((item) => {
        if (!keyword) {
          return true
        }

        return [item.username, item.displayName, item.email, item.phone, item.employeeNumber, item.externalId].some((value) =>
          String(value ?? '').toLowerCase().includes(keyword),
        )
      })
  }

  private activeItems(): User[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private extractKeyword(where: Prisma.UserWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { username?: { contains?: string } }

      return typeof candidate.username?.contains === 'string'
    }) as { username?: { contains?: string } } | undefined

    return firstContains?.username?.contains?.toLowerCase()
  }

  private toRecord(item: User): UserRecord {
    return {
      ...item,
      department: item.departmentId ? this.createDepartment() : null,
    }
  }

  private createUser(overrides: Partial<User> = {}): User {
    const now = new Date('2026-07-16T00:00:00.000Z')

    return {
      id: randomUUID(),
      externalId: null,
      username: 'user',
      displayName: '用户',
      email: null,
      phone: null,
      employeeNumber: null,
      departmentId: null,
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

  private createDepartment(): Department {
    const now = new Date('2026-07-16T00:00:00.000Z')

    return {
      id: departmentId,
      code: 'solution',
      name: '解决方案组',
      description: null,
      parentId: null,
      path: departmentId,
      level: 1,
      sortOrder: 0,
      isEnabled: true,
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

describe('User API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(UserRepository)
      .useClass(InMemoryUserRepository)
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('creates, lists, reads, updates, moves, changes status and deletes a user', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('x-request-id', 'stage-21-user-request')
      .send({
        username: ' Alice ',
        displayName: ' Alice ',
        email: ' ALICE@EXAMPLE.COM ',
        departmentId,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.requestId).toBe('stage-21-user-request')
    expect(createResponse.body.data.username).toBe('alice')
    expect(createResponse.body.data.email).toBe('alice@example.com')
    expect(createResponse.body.data.password).toBeUndefined()
    expect(createResponse.body.data.roles).toBeUndefined()
    expect(createResponse.body.data.permissions).toBeUndefined()

    const created = createResponse.body.data

    await request(app.getHttpServer()).get('/api/v1/users?keyword=alice').expect(200)
    await request(app.getHttpServer()).get(`/api/v1/users/${created.id}`).expect(200)

    const updateResponse = await request(app.getHttpServer())
      .put(`/api/v1/users/${created.id}`)
      .send({
        displayName: 'Alice New',
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.displayName).toBe('Alice New')

    const departmentResponse = await request(app.getHttpServer())
      .patch(`/api/v1/users/${created.id}/department`)
      .send({
        departmentId: null,
        version: 2,
      })
      .expect(200)

    expect(departmentResponse.body.data.departmentId).toBeNull()

    const statusResponse = await request(app.getHttpServer())
      .patch(`/api/v1/users/${created.id}/status`)
      .send({
        status: 'DISABLED',
        version: 3,
      })
      .expect(200)

    expect(statusResponse.body.data.status).toBe('DISABLED')

    await request(app.getHttpServer()).delete(`/api/v1/users/${created.id}?version=4`).expect(204)
    await request(app.getHttpServer()).get(`/api/v1/users/${created.id}`).expect(404)
  })

  it('rejects unique field conflict, missing department and invalid payloads', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/users')
      .send({
        username: 'duplicate',
        displayName: 'Duplicate',
        email: 'duplicate@example.com',
        extra: 'forbidden',
      })
      .expect(400)

    await request(app.getHttpServer())
      .post('/api/v1/users')
      .send({
        username: 'duplicate',
        displayName: 'Duplicate',
        email: 'duplicate@example.com',
      })
      .expect(201)

    await request(app.getHttpServer())
      .post('/api/v1/users')
      .send({
        username: 'duplicate',
        displayName: 'Duplicate 2',
      })
      .expect(409)

    await request(app.getHttpServer())
      .post('/api/v1/users')
      .send({
        username: 'missing-department',
        displayName: 'Missing Department',
        departmentId: missingDepartmentId,
      })
      .expect(404)

    await request(app.getHttpServer())
      .post('/api/v1/users')
      .send({
        username: 'bad-email',
        displayName: 'Bad Email',
        email: 'not-email',
      })
      .expect(400)

    await request(app.getHttpServer()).get('/api/v1/users/not-a-uuid').expect(400)
  })

  it('protects system users and detects optimistic lock conflict', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${systemUserId}/status`)
      .send({
        status: 'DISABLED',
        version: 1,
      })
      .expect(409)

    await request(app.getHttpServer()).delete(`/api/v1/users/${systemUserId}?version=1`).expect(409)

    await request(app.getHttpServer())
      .put(`/api/v1/users/${systemUserId}`)
      .send({
        displayName: '系统用户',
        userType: 'INTERNAL',
        version: 1,
      })
      .expect(409)

    await request(app.getHttpServer())
      .put(`/api/v1/users/${systemUserId}`)
      .send({
        displayName: '系统用户',
        version: 999,
      })
      .expect(409)
  })
})
