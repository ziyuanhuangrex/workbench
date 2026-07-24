import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRecord, AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'

const activeUser = createUser({ username: 'demo-user', status: 'ACTIVE' })
const disabledUser = createUser({ username: 'disabled-user', status: 'DISABLED' })
const lockedUser = createUser({ username: 'locked-user', status: 'LOCKED' })
const deletedUser = createUser({ username: 'deleted-user', deletedAt: new Date('2026-01-01T00:00:00.000Z') })

class InMemoryAuthUserRepository {
  private readonly users = [activeUser, disabledUser, lockedUser, deletedUser]

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.users.find((user) => user.username === username) ?? null
  }

  async findByExternalId(externalId: string): Promise<AuthUserRecord | null> {
    return this.users.find((user) => user.externalId === externalId) ?? null
  }
}

function createUser(overrides: Partial<AuthUserRecord>): AuthUserRecord {
  return {
    id: '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a',
    externalId: null,
    username: 'demo-user',
    displayName: '演示用户',
    departmentId: '7a4f8ceb-cb1f-42c6-92c8-a813b29afb8c',
    userType: 'INTERNAL',
    status: 'ACTIVE',
    isSystem: false,
    deletedAt: null,
    ...overrides,
  }
}

describe('Authentication API e2e', () => {
  let app: INestApplication

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AuthUserRepository)
      .useValue(new InMemoryAuthUserRepository())
      .overrideProvider(EffectivePermissionService)
      .useValue({ getEffectivePermissions: async (userId: string) => new Set(userId === activeUser.id ? ['operation-audit:read'] : []) })
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterEach(async () => {
    await app.close()
  })

  it('keeps health and system ping public', async () => {
    await request(app.getHttpServer()).get('/health').expect(200)
    await request(app.getHttpServer()).get('/api/v1/system/ping').expect(200)
  })

  it('requires authentication for /auth/me and returns stable CurrentUser', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401)
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', '   ').expect(401)
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', activeUser.id).expect(401)
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', 'missing-user').expect(401)
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', 'disabled-user').expect(403)
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', 'locked-user').expect(403)
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', 'deleted-user').expect(403)

    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('x-request-id', 'stage-23-auth-request')
      .set('x-dev-user', ' Demo-User ')
      .set('x-random-header', 'ignored')
      .expect(200)

    expect(response.body.requestId).toBe('stage-23-auth-request')
    expect(response.body.data).toEqual({
      id: activeUser.id,
      externalId: null,
      username: 'demo-user',
      displayName: '演示用户',
      departmentId: activeUser.departmentId,
      userType: 'INTERNAL',
      status: 'ACTIVE',
      isSystem: false,
      permissionCodes: ['operation-audit:read'],
      authenticationSource: 'DEVELOPMENT',
    })
    expect(response.body.data).not.toHaveProperty('email')
    expect(response.body.data).not.toHaveProperty('phone')
    expect(response.body.data).not.toHaveProperty('employeeNumber')
    expect(response.body.data).not.toHaveProperty('roles')
    expect(response.body.data).not.toHaveProperty('permissions')
    expect(response.body.data).not.toHaveProperty('token')
    expect(response.body.data).not.toHaveProperty('passwordHash')
  })

  it('requires authentication before business APIs can reach permission checks', async () => {
    await request(app.getHttpServer()).get('/api/v1/business-scenes').expect(401)
  })
})
