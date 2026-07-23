import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { DatabaseService } from '../src/infrastructure/database/database.service'
import { DemoDataRepository } from '../src/modules/demo-data/demo-data.repository'
import { OperationAuditService } from '../src/modules/operation-audit/operation-audit.service'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { PERMISSIONS } from '../src/modules/authorization/authorization.constants'
import { configureApp } from '../src/bootstrap'

const admin = { id: '11111111-1111-4111-8111-111111111111', username: 'dev-system-admin' }
const employee = { id: '22222222-2222-4222-8222-222222222222', username: 'dev-employee' }
const empty = () => ({ existing: 0, created: 0, restored: 0 })

describe('Demo knowledge package reset API e2e', () => {
  let app: INestApplication
  const resetBusinessDemoData = jest.fn().mockResolvedValue({
    businessScenes: empty(), businessStages: empty(), products: empty(), materialTypes: empty(),
    knowledgePackages: { existing: 4, created: 0, restored: 2 }, fileAssets: empty(), fileVersions: empty(),
    packageFiles: { existing: 8, created: 0, restored: 2 },
  })
  const recordSuccess = jest.fn().mockResolvedValue(undefined)

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthUserRepository).useValue({
        findByUsername: async (username: string) => ({
          ...(username === admin.username ? admin : employee), externalId: null, displayName: username, departmentId: null,
          userType: 'INTERNAL', status: 'ACTIVE', isSystem: username === admin.username, deletedAt: null,
        }),
        findByExternalId: async () => null,
      })
      .overrideProvider(EffectivePermissionService).useValue({ getEffectivePermissions: async (id: string) => new Set(id === admin.id ? [PERMISSIONS.KNOWLEDGE_PACKAGE.UPDATE, PERMISSIONS.KNOWLEDGE_PACKAGE.DELETE] : []) })
      .overrideProvider(DatabaseService).useValue({ onModuleInit: async () => undefined, onModuleDestroy: async () => undefined })
      .overrideProvider(DemoDataRepository).useValue({ resetBusinessDemoData })
      .overrideProvider(OperationAuditService).useValue({ recordSuccess })
      .compile()
    app = module.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => app.close())

  it('allows an authorized administrator and returns a stable summary', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/demo-data/knowledge-packages/reset').set('x-dev-user', admin.username).expect(201)
    expect(response.body.data ?? response.body).toMatchObject({ restoredCount: 2, createdCount: 0, existingCount: 4, relationRestoredCount: 2 })
    expect(resetBusinessDemoData).toHaveBeenCalledTimes(1)
    expect(recordSuccess).toHaveBeenCalledTimes(1)
  })

  it('rejects unauthenticated and insufficiently privileged callers', async () => {
    await request(app.getHttpServer()).post('/api/v1/demo-data/knowledge-packages/reset').expect(401)
    await request(app.getHttpServer()).post('/api/v1/demo-data/knowledge-packages/reset').set('x-dev-user', employee.username).expect(403)
  })
})
