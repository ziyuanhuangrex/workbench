import assert from 'node:assert/strict'
import test from 'node:test'
import { createApiRecentUsageRepository } from './apiRecentUsageRepository.js'

test('RecentUsage API repository uses authenticated routes without owner identity', async () => {
  const calls = []
  const repository = createApiRecentUsageRepository({
    client: {
      get(path) { calls.push({ method: 'GET', path }); return Promise.resolve({ items: [] }) },
      post(path, body) { calls.push({ method: 'POST', path, body }); return Promise.resolve({ id: 'recent-1' }) },
      delete(path) { calls.push({ method: 'DELETE', path }); return Promise.resolve({ deletedCount: 1 }) },
    },
  })

  await repository.list()
  await repository.record('pack-1')
  await repository.clear()

  assert.deepEqual(calls, [
    { method: 'GET', path: '/recent-usages?page=1&pageSize=50' },
    { method: 'POST', path: '/recent-usages', body: { knowledgePackageId: 'pack-1' } },
    { method: 'DELETE', path: '/recent-usages' },
  ])
  assert.equal(JSON.stringify(calls).includes('userKey'), false)
  assert.equal(JSON.stringify(calls).includes('userId'), false)
})
