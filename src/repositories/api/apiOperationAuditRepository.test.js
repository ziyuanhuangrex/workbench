import assert from 'node:assert/strict'
import test from 'node:test'
import { createApiOperationAuditRepository } from './apiOperationAuditRepository.js'

test('operation audit repository sends pagination and filters to the real API path', async () => {
  let path = ''
  const repository = createApiOperationAuditRepository({ client: { get(value) { path = value; return Promise.resolve({ items: [] }) } } })
  await repository.list({ page: 2, action: 'package-file:bind', resourceType: 'package-file' })
  assert.equal(path, '/operation-audits?page=2&pageSize=20&action=package-file%3Abind&resourceType=package-file')
})

test('cleared filters are omitted so the complete first page is requested', async () => {
  let path = ''
  const repository = createApiOperationAuditRepository({ client: { get(value) { path = value; return Promise.resolve({ items: [] }) } } })
  await repository.list({ page: 1, action: '', resourceType: '' })
  assert.equal(path, '/operation-audits?page=1&pageSize=20')
})

test('CSV export sends current filters without page parameters and uses the blob client', async () => {
  let request = null
  const repository = createApiOperationAuditRepository({ client: {
    download(path, options) { request = { path, options }; return Promise.resolve({ blob: new Blob(['csv']), filename: 'operation-audits.csv' }) },
  } })
  const result = await repository.exportCsv({ action: 'package-file:bind', resourceType: 'package-file' })
  assert.deepEqual(request, {
    path: '/operation-audits/export?action=package-file%3Abind&resourceType=package-file',
    options: { accept: 'text/csv' },
  })
  assert.equal(result.filename, 'operation-audits.csv')
  assert.equal(request.path.includes('page='), false)
})
