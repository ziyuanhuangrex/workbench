import assert from 'node:assert/strict'
import test from 'node:test'
import { createOperationAuditService } from './operationAuditService.js'

test('API mode returns repository data without fabricated fallback', async () => {
  const expected = { items: [], pagination: { page: 1, totalPages: 0 } }
  const service = createOperationAuditService({ config: { dataSource: 'api' }, repository: { list: async () => expected } })
  assert.equal(service.isSupported(), true)
  assert.equal(await service.list({ page: 1 }), expected)
})

test('local mode reports that server operation audits are unsupported', async () => {
  const service = createOperationAuditService({ config: { dataSource: 'local' }, repository: { list: async () => ({ items: [{ fake: true }] }) } })
  assert.equal(service.isSupported(), false)
  assert.throws(() => service.list(), /本地模式不提供服务器操作审计/)
  assert.throws(() => service.exportCsv(), /本地模式不提供服务器操作审计/)
})

test('API mode delegates CSV export without changing its filters', async () => {
  const expected = { blob: new Blob(['csv']), filename: 'operation-audits.csv' }
  let params
  const service = createOperationAuditService({ config: { dataSource: 'api' }, repository: {
    list: async () => ({ items: [] }), exportCsv: async (value) => { params = value; return expected },
  } })
  assert.equal(await service.exportCsv({ action: 'operation-audit:export' }), expected)
  assert.deepEqual(params, { action: 'operation-audit:export' })
})
