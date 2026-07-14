import { Controller, Get, INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'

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
    }).compile()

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
    const response = await request(app.getHttpServer()).get('/api/v1/test-errors/unknown').expect(500)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('INTERNAL_ERROR')
    expect(response.body.message).toBe('Internal server error')
    expect(JSON.stringify(response.body)).not.toContain('secret internal failure')
    expect(response.body.stack).toBeUndefined()
  })
})
