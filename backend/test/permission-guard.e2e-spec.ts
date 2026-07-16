import { Controller, Get, INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRecord, AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { Public } from '../src/modules/auth/decorators/public.decorator'
import { PERMISSIONS } from '../src/modules/authorization/authorization.constants'
import { RequirePermissions } from '../src/modules/authorization/decorators/require-permissions.decorator'
import { EffectivePermissionRepository } from '../src/modules/authorization/effective-permission.repository'
import { PermissionMatchMode } from '../src/modules/authorization/permission-match-mode.enum'

const activeUser = createUser({ username: 'demo-user', status: 'ACTIVE' })
const noPermissionUser = createUser({ username: 'no-permission', status: 'ACTIVE' })
const disabledUser = createUser({ username: 'disabled-user', status: 'DISABLED' })
const lockedUser = createUser({ username: 'locked-user', status: 'LOCKED' })

@Controller('permission-guard-test')
class PermissionGuardTestController {
  @Get('all')
  @RequirePermissions({
    permissions: [PERMISSIONS.PERMISSION.READ, PERMISSIONS.PERMISSION.UPDATE],
    mode: PermissionMatchMode.ALL,
  })
  all(): { ok: true } {
    return { ok: true }
  }

  @Get('any')
  @RequirePermissions({
    permissions: [PERMISSIONS.PERMISSION.DELETE, PERMISSIONS.PERMISSION.READ],
    mode: PermissionMatchMode.ANY,
  })
  any(): { ok: true } {
    return { ok: true }
  }

  @Get('public')
  @Public()
  @RequirePermissions({
    permissions: [PERMISSIONS.PERMISSION.DELETE],
  })
  publicRoute(): { ok: true } {
    return { ok: true }
  }
}

class InMemoryAuthUserRepository {
  private readonly users = [activeUser, noPermissionUser, disabledUser, lockedUser]

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.users.find((user) => user.username === username) ?? null
  }

  async findByExternalId(externalId: string): Promise<AuthUserRecord | null> {
    return this.users.find((user) => user.externalId === externalId) ?? null
  }
}

class InMemoryEffectivePermissionRepository {
  async findEffectivePermissionCodesByUserId(userId: string): Promise<{ code: string }[]> {
    if (userId === activeUser.id) {
      return [{ code: PERMISSIONS.PERMISSION.READ }, { code: PERMISSIONS.PERMISSION.UPDATE }]
    }

    return []
  }
}

function createUser(overrides: Partial<AuthUserRecord>): AuthUserRecord {
  return {
    id: overrides.username === 'no-permission' ? '4a262dd8-e671-4559-8e79-fc057e0a17e2' : '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a',
    externalId: null,
    username: 'demo-user',
    displayName: '演示用户',
    departmentId: null,
    userType: 'INTERNAL',
    status: 'ACTIVE',
    isSystem: false,
    deletedAt: null,
    ...overrides,
  }
}

describe('PermissionGuard e2e', () => {
  let app: INestApplication

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [PermissionGuardTestController],
    })
      .overrideProvider(AuthUserRepository)
      .useValue(new InMemoryAuthUserRepository())
      .overrideProvider(EffectivePermissionRepository)
      .useValue(new InMemoryEffectivePermissionRepository())
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterEach(async () => {
    await app.close()
  })

  it('protects declared routes and keeps public routes accessible', async () => {
    await request(app.getHttpServer()).get('/api/v1/permission-guard-test/public').expect(200)
    await request(app.getHttpServer()).get('/api/v1/permission-guard-test/all').expect(401)
    await request(app.getHttpServer()).get('/api/v1/permission-guard-test/all').set('x-dev-user', 'missing-user').expect(401)
    await request(app.getHttpServer()).get('/api/v1/permission-guard-test/all').set('x-dev-user', 'disabled-user').expect(403)
    await request(app.getHttpServer()).get('/api/v1/permission-guard-test/all').set('x-dev-user', 'locked-user').expect(403)
    await request(app.getHttpServer()).get('/api/v1/permission-guard-test/all').set('x-dev-user', 'no-permission').expect(403)
    await request(app.getHttpServer()).get('/api/v1/permission-guard-test/all').set('x-dev-user', 'demo-user').expect(200)
    await request(app.getHttpServer()).get('/api/v1/permission-guard-test/any').set('x-dev-user', 'demo-user').expect(200)
  })

  it('keeps system public, protects business APIs and keeps auth/me shape stable', async () => {
    await request(app.getHttpServer()).get('/api/v1/system/ping').expect(200)
    await request(app.getHttpServer()).get('/api/v1/business-scenes').expect(401)
    await request(app.getHttpServer()).get('/api/v1/business-scenes').set('x-dev-user', 'no-permission').expect(403)

    const response = await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', 'demo-user').expect(200)
    expect(response.body.data).not.toHaveProperty('roles')
    expect(response.body.data).not.toHaveProperty('permissions')
  })
})
