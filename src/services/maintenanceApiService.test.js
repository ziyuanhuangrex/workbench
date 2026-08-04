import assert from 'node:assert/strict'
import test from 'node:test'
import { readAllPages } from './maintenanceApiService.js'

test('readAllPages uses pagination metadata instead of the first page length', async () => {
  const calls = []
  const responses = new Map([
    ['/products?page=1&pageSize=100&sortBy=sortOrder&sortOrder=asc', {
      items: [{ id: 'p1' }],
      pagination: { page: 1, pageSize: 100, total: 101, totalPages: 2 },
    }],
    ['/products?page=2&pageSize=100&sortBy=sortOrder&sortOrder=asc', {
      items: [{ id: 'p2' }],
      pagination: { page: 2, pageSize: 100, total: 101, totalPages: 2 },
    }],
  ])
  const get = async (url) => {
    calls.push(url)
    return responses.get(url)
  }

  const items = await readAllPages('/products', 'page=1&pageSize=100&sortBy=sortOrder&sortOrder=asc', get)
  assert.deepEqual(items.map((item) => item.id), ['p1', 'p2'])
  assert.deepEqual(calls, [...responses.keys()])
})
