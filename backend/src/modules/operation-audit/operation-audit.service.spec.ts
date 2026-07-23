import 'reflect-metadata'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { ListOperationAuditsQueryDto } from './dto/list-operation-audits-query.dto'
import { OperationAuditRepository } from './operation-audit.repository'
import { createOperationAuditCsv, OperationAuditService, sanitizeAuditMetadata } from './operation-audit.service'

describe('OperationAuditService', () => {
  let repository: jest.Mocked<OperationAuditRepository>
  let service: OperationAuditService

  beforeEach(() => {
    repository = { create: jest.fn(), count: jest.fn(), findMany: jest.fn() } as unknown as jest.Mocked<OperationAuditRepository>
    service = new OperationAuditService(repository, { error: jest.fn() } as unknown as BackendLoggerService)
  })

  it('writes the trusted actor and sanitized metadata', async () => {
    repository.create.mockResolvedValue({} as never)
    await service.recordSuccess({
      context: { actorUserId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e', requestId: 'req-1' },
      action: 'knowledge-package:create', resourceType: 'knowledge-package', resourceId: 'package-1',
      summary: '创建知识包', metadata: { name: '公开名称', password: 'secret', nested: { storageKey: '/private/file', safe: true } },
    })
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({
      actorUser: { connect: { id: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e' } },
      result: 'success', requestId: 'req-1', metadata: { name: '公开名称', nested: { safe: true } },
    }))
  })

  it('queries with filters, pagination, and repository default descending order', async () => {
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([])
    const result = await service.list({ page: 2, pageSize: 10, actorUserId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e', action: 'package-file:bind', resourceType: 'package-file', result: 'success', startTime: '2026-07-01T00:00:00.000Z', endTime: '2026-07-31T23:59:59.000Z' })
    expect(repository.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10 }))
    expect(repository.count).toHaveBeenCalledWith(expect.objectContaining({ action: 'package-file:bind', resourceType: 'package-file' }))
    expect(result.pagination).toEqual({ page: 2, pageSize: 10, total: 1, totalPages: 1 })
  })

  it('paginates every filtered record exactly once and returns accurate out-of-range metadata', async () => {
    const createdAt = new Date('2026-07-23T08:00:00.000Z')
    const records = ['audit-5', 'audit-4', 'audit-3', 'audit-2', 'audit-1'].map((id) => ({ id, createdAt }))
    repository.count.mockImplementation(async (where) => where.action === 'knowledge-package:delete' ? records.length : 0)
    repository.findMany.mockImplementation(async ({ where, skip, take }) => (
      where.action === 'knowledge-package:delete' ? records.slice(skip, skip + take) : []
    ) as never)

    const first = await service.list({ page: 1, pageSize: 3, action: 'knowledge-package:delete' })
    const second = await service.list({ page: 2, pageSize: 3, action: 'knowledge-package:delete' })
    const beyond = await service.list({ page: 3, pageSize: 3, action: 'knowledge-package:delete' })
    const firstIds = first.items.map(({ id }) => id)
    const secondIds = second.items.map(({ id }) => id)

    expect(firstIds).toEqual(['audit-5', 'audit-4', 'audit-3'])
    expect(secondIds).toEqual(['audit-2', 'audit-1'])
    expect(firstIds.filter((id) => secondIds.includes(id))).toEqual([])
    expect([...firstIds, ...secondIds].sort()).toEqual(records.map(({ id }) => id).sort())
    expect(first.pagination).toEqual({ page: 1, pageSize: 3, total: 5, totalPages: 2 })
    expect(beyond.items).toEqual([])
    expect(beyond.pagination).toEqual({ page: 3, pageSize: 3, total: 5, totalPages: 2 })
  })

  it('rejects invalid pagination, UUID, action, and time values', async () => {
    const dto = plainToInstance(ListOperationAuditsQueryDto, { page: 0, pageSize: 101, actorUserId: 'bad', action: 'invented', startTime: 'yesterday' })
    expect((await validate(dto)).length).toBeGreaterThanOrEqual(5)
  })

  it('recursively removes sensitive keys', () => {
    expect(sanitizeAuditMetadata({ authorization: 'bearer', token: 'x', safe: [{ objectKey: 'x', count: 2 }] })).toEqual({ safe: [{ count: 2 }] })
  })

  it('exports filtered records before writing one safe summary audit', async () => {
    const item = auditRecord({ summary: '中文,含"引号"\n换行', resourceId: '=FORMULA', requestId: '@request' })
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([item])
    repository.create.mockResolvedValue({} as never)

    const result = await service.exportCsv(
      { action: 'knowledge-package:delete', resourceType: 'knowledge-package' },
      { actorUserId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e', requestId: 'export-request' },
    )

    expect(repository.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ action: 'knowledge-package:delete', resourceType: 'knowledge-package' }),
      skip: 0, take: 1000,
    })
    expect(result.content.startsWith('\uFEFF')).toBe(true)
    expect(result.content).toContain('"中文,含""引号""\n换行"')
    expect(result.content).toContain(`"'=FORMULA"`)
    expect(result.content).toContain(`"'@request"`)
    expect(result.content).not.toMatch(/metadata|password|storageKey/)
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({
      action: 'operation-audit:export', resourceType: 'operation-audit', result: 'success',
      metadata: expect.objectContaining({ exportedCount: 1, totalMatched: 1, truncated: false }),
    }))
  })

  it('escapes CSV formula prefixes and marks truncated exports', () => {
    const csv = createOperationAuditCsv([
      auditRecord({ resourceId: '  +SUM(A1)', summary: '-danger', requestId: '@cmd' }),
    ], true)
    expect(csv).toContain(`"'  +SUM(A1)"`)
    expect(csv).toContain(`"'-danger"`)
    expect(csv).toContain(`"'@cmd"`)
    expect(csv).toContain('结果已截断，仅导出前 1000 条')
  })
})

function auditRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'audit-1', actorUserId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
    action: 'knowledge-package:delete', resourceType: 'knowledge-package', resourceId: 'package-1',
    result: 'success', summary: '删除知识包', metadata: { password: 'never-export' }, requestId: 'request-1',
    createdAt: new Date('2026-07-23T08:00:00.000Z'),
    actorUser: { id: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e', username: 'admin', displayName: '管理员' },
    ...overrides,
  } as never
}
