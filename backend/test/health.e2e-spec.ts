import { Controller, Get, INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { DatabaseService } from '../src/infrastructure/database/database.service'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'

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

class FakeDatabaseService {
  async checkHealth(): Promise<{ status: 'ok'; message: string }> {
    return { status: 'ok', message: 'E2E in-memory database is healthy.' }
  }

  async onModuleInit(): Promise<void> {}

  async onModuleDestroy(): Promise<void> {}
}

@Controller('test-errors')
class TestErrorController {
  @Get('unknown')
  throwUnknownError(): never {
    throw new Error('secret internal failure')
  }
}

describe('API foundation e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestErrorController],
    })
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

  it('GET /health keeps the original health response shape', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200)

    expect(response.body.status).toBe('ok')
    expect(response.body.service).toBeDefined()
    expect(response.body.version).toBeDefined()
    expect(response.body.timestamp).toBeDefined()
    expect(response.body.success).toBeUndefined()
    expect(response.headers['x-request-id']).toBeDefined()
  })

  it('GET /health/ready exposes only safe database readiness fields', async () => {
    const response = await request(app.getHttpServer()).get('/health/ready').expect(200)

    expect(response.body.status).toBe('ok')
    expect(response.body.timestamp).toBeDefined()
    expect(Object.keys(response.body).sort()).toEqual(['status', 'timestamp'])
    expect(JSON.stringify(response.body)).not.toContain('DATABASE_URL')
    expect(JSON.stringify(response.body)).not.toContain('postgresql://')
  })

  it('GET /api/v1/system/ping returns a wrapped success response', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/system/ping').expect(200)

    expect(response.body.success).toBe(true)
    expect(response.body.code).toBe('SUCCESS')
    expect(response.body.message).toBe('OK')
    expect(response.body.data.message).toBe('pong')
    expect(response.body.requestId).toBeDefined()
    expect(response.body.timestamp).toBeDefined()
    expect(response.headers['x-request-id']).toBe(response.body.requestId)
  })

  it('keeps a valid external request id', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/system/ping')
      .set('x-request-id', 'test-request-123')
      .expect(200)

    expect(response.headers['x-request-id']).toBe('test-request-123')
    expect(response.body.requestId).toBe('test-request-123')
  })

  it('rejects invalid pagination parameters with a stable validation error', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/system/pagination-demo?page=0&pageSize=1000')
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.requestId).toBeDefined()
    expect(response.body.stack).toBeUndefined()
  })

  it('rejects non-whitelisted query parameters', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/system/pagination-demo?page=1&pageSize=20&unexpected=true')
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.details).toBeDefined()
  })

  it('returns a stable not found response', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/not-exists').expect(404)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('NOT_FOUND')
    expect(response.body.path).toBe('/api/v1/not-exists')
    expect(response.body.stack).toBeUndefined()
  })

  it('does not leak unknown exception details', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/test-errors/unknown')
      .set('x-dev-user', AUTHENTICATED_TEST_USER)
      .set('x-request-id', 'unknown-error-request')
      .expect(500)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('INTERNAL_ERROR')
    expect(response.body.message).toBe('Internal server error')
    expect(response.body.requestId).toBe('unknown-error-request')
    expect(response.headers['x-request-id']).toBe('unknown-error-request')
    expect(JSON.stringify(response.body)).not.toContain('secret internal failure')
    expect(JSON.stringify(response.body)).not.toContain('/Users/')
    expect(JSON.stringify(response.body)).not.toContain('health.e2e-spec.ts')
    expect(response.body.stack).toBeUndefined()
  })
})
