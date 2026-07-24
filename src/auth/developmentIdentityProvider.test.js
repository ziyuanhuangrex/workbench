import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getDevelopmentAuthHeaders,
  isAllowedDevelopmentUsername,
  resolveDevelopmentUsername,
  setDevelopmentUsername,
} from './developmentIdentityProvider.js'

function createStore(initialValue = '') {
  let value = initialValue
  return {
    get() {
      return value
    },
    set(nextValue) {
      value = nextValue
      return true
    },
    clear() {
      value = ''
      return true
    },
  }
}

const developmentApiConfig = {
  developmentIdentityEnabled: true,
  canSendDevelopmentHeader: true,
  developmentUsername: 'dev-system-admin',
}

test('URL parameter has priority over localStorage and environment username', () => {
  const store = createStore('dev-knowledge-user')
  const username = resolveDevelopmentUsername(developmentApiConfig, store, '?devUser=dev-knowledge-admin')

  assert.equal(username, 'dev-knowledge-admin')
  assert.equal(store.get(), 'dev-knowledge-admin')
})

test('localStorage username has priority over environment username', () => {
  const store = createStore('dev-knowledge-user')

  assert.equal(resolveDevelopmentUsername(developmentApiConfig, store, ''), 'dev-knowledge-user')
})

test('environment username is used when no URL or localStorage username exists', () => {
  assert.equal(resolveDevelopmentUsername(developmentApiConfig, createStore(''), ''), 'dev-system-admin')
})

test('invalid URL and localStorage usernames are rejected and do not create headers', () => {
  assert.equal(resolveDevelopmentUsername(developmentApiConfig, createStore('admin role'), '?devUser=real-user'), 'dev-system-admin')
  assert.deepEqual(
    getDevelopmentAuthHeaders({ ...developmentApiConfig, developmentUsername: '' }, createStore('bad-user')),
    {},
  )
})

test('allowed username creates only x-dev-user header', () => {
  const headers = getDevelopmentAuthHeaders(developmentApiConfig, createStore('dev-knowledge-admin'))

  assert.deepEqual(headers, { 'x-dev-user': 'dev-knowledge-admin' })
  assert.equal(Object.hasOwn(headers, 'Authorization'), false)
})

test('disabled development identity never produces development header', () => {
  const headers = getDevelopmentAuthHeaders(
    {
      developmentIdentityEnabled: false,
      canSendDevelopmentHeader: false,
      developmentUsername: 'dev-system-admin',
    },
    createStore('dev-system-admin'),
  )

  assert.deepEqual(headers, {})
})

test('uuid, role and permission style values are not allowed usernames', () => {
  assert.equal(isAllowedDevelopmentUsername('2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a'), false)
  assert.equal(isAllowedDevelopmentUsername('system-admin'), false)
  assert.equal(isAllowedDevelopmentUsername('permission:read'), false)
})

test('setDevelopmentUsername rejects non-whitelisted users', () => {
  const store = createStore('')

  assert.equal(setDevelopmentUsername('random-user', store), false)
  assert.equal(store.get(), '')
  assert.equal(setDevelopmentUsername('dev-no-permission', store), true)
  assert.equal(store.get(), 'dev-no-permission')
})
