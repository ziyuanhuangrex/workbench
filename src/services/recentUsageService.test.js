import assert from 'node:assert/strict'
import test from 'node:test'
import { createRecentUsageService } from './recentUsageService.js'

test('RecentUsage API failure propagates without local fallback', async () => {
  const expected = new Error('api failed')
  let localCalled = false
  const service = createRecentUsageService({
    config: { dataSource: 'api' },
    apiRepository: { record: () => Promise.reject(expected) },
    localRepository: { record() { localCalled = true; return Promise.resolve(null) } },
  })
  await assert.rejects(() => service.record({ id: 'pack-1' }), (error) => error === expected)
  assert.equal(localCalled, false)
})
