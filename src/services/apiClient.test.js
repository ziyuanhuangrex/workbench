import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ApiForbiddenError,
  ApiNetworkError,
  ApiRequestError,
  ApiUnauthorizedError,
} from '../api/apiErrors.js'
import { createRequestClient } from './apiClient.js'
import { createSessionExpiryChannel } from '../auth/sessionExpiry.js'

function createJsonResponse(status, body, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: {
      get(name) {
        const key = Object.keys(headers).find((item) => item.toLowerCase() === name.toLowerCase())
        if (key) return headers[key]
        if (name.toLowerCase() === 'content-type') return 'application/json'
        return null
      },
    },
    async json() {
      return body
    },
  }
}

test('adds development x-dev-user header through the auth header provider', async () => {
  let captured
  const client = createRequestClient({
    baseUrl: '/api/v1',
    authHeadersProvider: () => ({ 'x-dev-user': 'dev-system-admin' }),
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return createJsonResponse(200, { data: { ok: true }, requestId: 'req-1' })
    },
  })

  const result = await client.get('/products')

  assert.deepEqual(result, { ok: true })
  assert.equal(captured.url, '/api/v1/products')
  assert.equal(captured.init.headers['x-dev-user'], 'dev-system-admin')
  assert.equal(captured.init.headers.Authorization, undefined)
})

test('does not add x-dev-user when auth provider returns no header', async () => {
  let captured
  const client = createRequestClient({
    baseUrl: '/api/v1',
    authHeadersProvider: () => ({}),
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return createJsonResponse(200, { data: [] })
    },
  })

  await client.get('/products')

  assert.equal(captured.init.headers['x-dev-user'], undefined)
})

test('serializes POST and PATCH JSON requests', async () => {
  const calls = []
  const client = createRequestClient({
    baseUrl: '/api/v1',
    authHeadersProvider: () => ({}),
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      return createJsonResponse(200, { data: { ok: true } })
    },
  })

  await client.post('/products', { name: 'GPU' })
  await client.patch('/products/1', { name: 'GPU2' })
  await client.delete('/products/1')

  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.headers['Content-Type'], 'application/json')
  assert.equal(calls[0].init.body, JSON.stringify({ name: 'GPU' }))
  assert.equal(calls[1].init.method, 'PATCH')
  assert.equal(calls[2].init.method, 'DELETE')
  assert.equal(calls[2].init.body, undefined)
})

test('sends FormData without forcing multipart Content-Type boundary', async () => {
  const calls = []
  const client = createRequestClient({
    baseUrl: '/api/v1',
    authHeadersProvider: () => ({}),
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      return createJsonResponse(200, { data: { ok: true } })
    },
  })
  const formData = new FormData()
  formData.append('file', new Blob(['x']), 'demo.pdf')

  await client.put('/file-uploads/session-1/content', formData)

  assert.equal(calls[0].init.method, 'PUT')
  assert.equal(calls[0].init.body, formData)
  assert.equal(calls[0].init.headers['Content-Type'], undefined)
})

test('maps 401, 403, 404, 500 and network failures to stable error classes', async () => {
  await assert.rejects(
    createFailingClient(401).get('/auth/me'),
    (error) => error instanceof ApiUnauthorizedError && error.requestId === 'rid-401',
  )
  await assert.rejects(
    createFailingClient(403).get('/products'),
    (error) => error instanceof ApiForbiddenError && error.requestId === 'rid-403',
  )
  await assert.rejects(
    createFailingClient(404).get('/missing'),
    (error) => error instanceof ApiRequestError && error.status === 404,
  )
  await assert.rejects(
    createFailingClient(500).get('/broken'),
    (error) => error instanceof ApiRequestError && error.status === 500,
  )
  await assert.rejects(
    createRequestClient({
      authHeadersProvider: () => ({}),
      fetchImpl: async () => {
        throw new Error('connection refused')
      },
    }).get('/products'),
    ApiNetworkError,
  )
})

test('any JSON or blob 401 notifies the centralized session-expiry handler', async () => {
  let calls = 0
  const client = createFailingClient(401, () => { calls += 1 })

  await assert.rejects(client.get('/products'), ApiUnauthorizedError)
  await assert.rejects(client.download('/files/1/download'), ApiUnauthorizedError)
  assert.equal(calls, 2)
})

test('parallel 401 responses trigger one major session-expiry notification', async () => {
  const channel = createSessionExpiryChannel()
  let calls = 0
  channel.subscribe(() => { calls += 1 })
  const client = createFailingClient(401, channel.notify)

  await Promise.allSettled([client.get('/one'), client.get('/two'), client.get('/three')])
  assert.equal(calls, 1)
})

test('403, other HTTP failures and network errors do not expire the session', async () => {
  let calls = 0
  const onExpired = () => { calls += 1 }

  for (const status of [400, 403, 404, 500]) {
    await assert.rejects(createFailingClient(status, onExpired).get('/failure'))
  }
  await assert.rejects(createRequestClient({
    authHeadersProvider: () => ({}),
    sessionExpiredHandler: onExpired,
    fetchImpl: async () => { throw new Error('offline') },
  }).get('/failure'), ApiNetworkError)

  assert.equal(calls, 0)
})

function createFailingClient(status, sessionExpiredHandler = () => {}) {
  return createRequestClient({
    baseUrl: '/api/v1',
    authHeadersProvider: () => ({}),
    sessionExpiredHandler,
    fetchImpl: async () =>
      createJsonResponse(
        status,
        {
          code: `CODE_${status}`,
          message: `message ${status}`,
          requestId: `rid-${status}`,
        },
        {
          'x-request-id': `rid-${status}`,
        },
      ),
  })
}
