import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { PERMISSIONS } from '../src/modules/authorization/authorization.constants'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { OperationAuditRepository } from '../src/modules/operation-audit/operation-audit.repository'
import { DatabaseService } from '../src/infrastructure/database/database.service'

const users = {
  admin: { id: '11111111-1111-4111-8111-111111111111', username: 'audit-admin', isSystem: true },
  employee: { id: '22222222-2222-4222-8222-222222222222', username: 'audit-employee', isSystem: false },
}
const records = [
  { id: 'a1', actorUserId: users.admin.id, action: 'knowledge-package:create', resourceType: 'knowledge-package', resourceId: 'p1', result: 'success', summary: '创建知识包', metadata: { code: 'safe' }, requestId: 'r1', createdAt: new Date('2026-07-21T10:00:00Z'), actorUser: { id: users.admin.id, username: users.admin.username, displayName: '审计管理员' } },
  { id: 'a2', actorUserId: users.admin.id, action: 'package-file:bind', resourceType: 'package-file', resourceId: 'pf1', result: 'success', summary: '绑定文件', metadata: null, requestId: 'r2', createdAt: new Date('2026-07-21T11:00:00Z'), actorUser: { id: users.admin.id, username: users.admin.username, displayName: '审计管理员' } },
  { id: 'a3', actorUserId: users.admin.id, action: 'knowledge-package:delete', resourceType: 'knowledge-package', resourceId: 'p3', result: 'success', summary: '删除知识包 3', metadata: null, requestId: 'r3', createdAt: new Date('2026-07-21T12:00:00Z'), actorUser: { id: users.admin.id, username: users.admin.username, displayName: '审计管理员' } },
  { id: 'a4', actorUserId: users.admin.id, action: 'knowledge-package:delete', resourceType: 'knowledge-package', resourceId: 'p4', result: 'success', summary: '删除知识包 4', metadata: null, requestId: 'r4', createdAt: new Date('2026-07-21T12:00:00Z'), actorUser: { id: users.admin.id, username: users.admin.username, displayName: '审计管理员' } },
  { id: 'a5', actorUserId: users.admin.id, action: 'knowledge-package:delete', resourceType: 'knowledge-package', resourceId: 'p5', result: 'success', summary: '删除知识包 5', metadata: null, requestId: 'r5', createdAt: new Date('2026-07-21T12:00:00Z'), actorUser: { id: users.admin.id, username: users.admin.username, displayName: '审计管理员' } },
]
const createAudit = jest.fn(async () => records[0])

describe('OperationAudit API e2e', () => {
  let app: INestApplication
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthUserRepository).useValue({
        findByUsername: async (username: string) => {
          const user = Object.values(users).find((item) => item.username === username)
          return user ? { ...user, externalId: null, displayName: user.username, departmentId: null, userType: 'INTERNAL', status: 'ACTIVE', deletedAt: null } : null
        },
        findByExternalId: async () => null,
      })
      .overrideProvider(EffectivePermissionService).useValue({ getEffectivePermissions: async (id: string) => new Set(id === users.admin.id ? [PERMISSIONS.OPERATION_AUDIT.READ] : []) })
      .overrideProvider(OperationAuditRepository).useValue({
        count: async (where: Record<string, unknown>) => filter(where).length,
        findMany: async ({ where, skip, take }: { where: Record<string, unknown>; skip: number; take: number }) => filter(where).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id)).slice(skip, skip + take),
        create: createAudit,
      })
      .overrideProvider(DatabaseService).useValue({ onModuleInit: async () => undefined, onModuleDestroy: async () => undefined })
      .compile()
    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })
  afterAll(async () => app.close())

  it('allows an administrator to filter and paginate without leaking sensitive fields', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/operation-audits?page=1&pageSize=1&action=package-file:bind&resourceType=package-file').set('x-dev-user', users.admin.username).expect(200)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.pagination.total).toBe(1)
    expect(response.body.data.items[0].action).toBe('package-file:bind')
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|storageKey|objectKey/)
  })

  it('rejects unauthenticated, unauthorized, and invalid queries', async () => {
    await request(app.getHttpServer()).get('/api/v1/operation-audits').expect(401)
    await request(app.getHttpServer()).get('/api/v1/operation-audits').set('x-dev-user', users.employee.username).expect(403)
    await request(app.getHttpServer()).get('/api/v1/operation-audits?page=0').set('x-dev-user', users.admin.username).expect(400)
    await request(app.getHttpServer()).get('/api/v1/operation-audits?pageSize=101').set('x-dev-user', users.admin.username).expect(400)
    await request(app.getHttpServer()).get('/api/v1/operation-audits?actorUserId=bad').set('x-dev-user', users.admin.username).expect(400)
    await request(app.getHttpServer()).get('/api/v1/operation-audits?unknown=true').set('x-dev-user', users.admin.username).expect(400)
  })

  it('returns stable, non-overlapping pages and accurate metadata', async () => {
    const path = '/api/v1/operation-audits?pageSize=2&action=knowledge-package:delete'
    const first = await request(app.getHttpServer()).get(`${path}&page=1`).set('x-dev-user', users.admin.username).expect(200)
    const second = await request(app.getHttpServer()).get(`${path}&page=2`).set('x-dev-user', users.admin.username).expect(200)
    const beyond = await request(app.getHttpServer()).get(`${path}&page=3`).set('x-dev-user', users.admin.username).expect(200)
    const firstIds = first.body.data.items.map(({ id }: { id: string }) => id)
    const secondIds = second.body.data.items.map(({ id }: { id: string }) => id)

    expect(firstIds).toEqual(['a5', 'a4'])
    expect(secondIds).toEqual(['a3'])
    expect(firstIds.filter((id: string) => secondIds.includes(id))).toEqual([])
    expect(first.body.data.pagination).toEqual({ page: 1, pageSize: 2, total: 3, totalPages: 2 })
    expect(beyond.body.data.items).toEqual([])
    expect(beyond.body.data.pagination).toEqual({ page: 3, pageSize: 2, total: 3, totalPages: 2 })
  })

  it('returns effective audit permission only for the authenticated user', async () => {
    const admin = await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', users.admin.username).expect(200)
    const employee = await request(app.getHttpServer()).get('/api/v1/auth/me').set('x-dev-user', users.employee.username).expect(200)

    expect(admin.body.data.permissionCodes).toContain(PERMISSIONS.OPERATION_AUDIT.READ)
    expect(employee.body.data.permissionCodes).toEqual([])
    expect(admin.body.data.id).toBe(users.admin.id)
    expect(employee.body.data.id).toBe(users.employee.id)
  })

  it('exports a safe filtered CSV in stable order and audits after taking the export snapshot', async () => {
    createAudit.mockClear()
    const response = await request(app.getHttpServer())
      .get('/api/v1/operation-audits/export?action=knowledge-package:delete&resourceType=knowledge-package')
      .set('x-dev-user', users.admin.username)
      .expect(200)

    expect(response.headers['content-type']).toContain('text/csv')
    expect(response.headers['content-disposition']).toContain('attachment')
    expect(response.headers['x-export-count']).toBe('3')
    expect(response.headers['x-export-truncated']).toBe('false')
    expect(response.text.startsWith('\uFEFF')).toBe(true)
    expect(response.text.indexOf('"p5"')).toBeLessThan(response.text.indexOf('"p4"'))
    expect(response.text.indexOf('"p4"')).toBeLessThan(response.text.indexOf('"p3"'))
    expect(response.text).not.toMatch(/metadata|password|storageKey|objectKey/)
    expect(response.text).not.toContain('operation-audit:export')
    expect(createAudit).toHaveBeenCalledWith(expect.objectContaining({
      action: 'operation-audit:export', resourceType: 'operation-audit', result: 'success',
    }))
  })

  it('protects CSV export with authentication, permission and strict filters', async () => {
    await request(app.getHttpServer()).get('/api/v1/operation-audits/export').expect(401)
    await request(app.getHttpServer()).get('/api/v1/operation-audits/export').set('x-dev-user', users.employee.username).expect(403)
    await request(app.getHttpServer()).get('/api/v1/operation-audits/export?unknown=true').set('x-dev-user', users.admin.username).expect(400)
  })
})

function filter(where: Record<string, unknown>) {
  return records.filter((item) => (!where.action || item.action === where.action) && (!where.resourceType || item.resourceType === where.resourceType) && (!where.resourceId || item.resourceId === where.resourceId) && (!where.result || item.result === where.result) && (!where.actorUserId || item.actorUserId === where.actorUserId))
}
