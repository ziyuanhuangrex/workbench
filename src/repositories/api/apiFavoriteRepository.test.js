import assert from 'node:assert/strict'
import test from 'node:test'
import { createApiFavoriteRepository } from './apiFavoriteRepository.js'

test('Favorite API repository uses authenticated routes without owner identity', async () => {
  const calls = []
  const repository = createApiFavoriteRepository({
    client: {
      get(path) { calls.push({ method: 'GET', path }); return Promise.resolve({ items: [] }) },
      post(path, body) { calls.push({ method: 'POST', path, body }); return Promise.resolve({ id: 'fav-1', version: 1 }) },
      delete(path) { calls.push({ method: 'DELETE', path }); return Promise.resolve(null) },
    },
  })

  await repository.list()
  await repository.status('pack-1')
  await repository.create('pack-1')
  await repository.remove({ id: 'fav-1', version: 2 })

  assert.deepEqual(calls, [
    { method: 'GET', path: '/favorites?page=1&pageSize=100' },
    { method: 'GET', path: '/favorites/status?knowledgePackageId=pack-1' },
    { method: 'POST', path: '/favorites', body: { knowledgePackageId: 'pack-1' } },
    { method: 'DELETE', path: '/favorites/fav-1?version=2' },
  ])
  assert.equal(JSON.stringify(calls).includes('userKey'), false)
  assert.equal(JSON.stringify(calls).includes('userId'), false)
})
