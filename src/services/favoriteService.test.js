import assert from 'node:assert/strict'
import test from 'node:test'
import { createFavoriteService } from './favoriteService.js'

test('Favorite API failure propagates without local fallback', async () => {
  const expected = new Error('api failed')
  let localCalled = false
  const service = createFavoriteService({
    config: { dataSource: 'api' },
    apiRepository: { list: () => Promise.reject(expected) },
    localRepository: { list() { localCalled = true; return Promise.resolve({ items: [] }) } },
  })
  await assert.rejects(() => service.list(), (error) => error === expected)
  assert.equal(localCalled, false)
})
