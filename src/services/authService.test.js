import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeCurrentUser } from './authService.js'

test('normalizes stable CurrentUser fields and excludes roles, permissions and sensitive fields', () => {
  const user = normalizeCurrentUser({
    id: 'user-1',
    externalId: null,
    username: 'dev-system-admin',
    displayName: '开发系统管理员',
    departmentId: null,
    userType: 'DEVELOPMENT',
    status: 'ACTIVE',
    isSystem: true,
    authenticationSource: 'DEVELOPMENT',
    roles: ['system-admin'],
    permissions: ['product:read'],
    email: 'hidden@example.com',
    phone: 'hidden',
    employeeNumber: 'hidden',
    token: 'hidden',
  })

  assert.deepEqual(user, {
    id: 'user-1',
    externalId: null,
    username: 'dev-system-admin',
    displayName: '开发系统管理员',
    departmentId: null,
    userType: 'DEVELOPMENT',
    status: 'ACTIVE',
    isSystem: true,
    authenticationSource: 'DEVELOPMENT',
  })
  assert.equal(Object.hasOwn(user, 'roles'), false)
  assert.equal(Object.hasOwn(user, 'permissions'), false)
  assert.equal(Object.hasOwn(user, 'email'), false)
  assert.equal(Object.hasOwn(user, 'phone'), false)
  assert.equal(Object.hasOwn(user, 'employeeNumber'), false)
  assert.equal(Object.hasOwn(user, 'token'), false)
})

test('rejects invalid CurrentUser response', () => {
  assert.throws(() => normalizeCurrentUser(null), /Invalid current user response/)
  assert.throws(() => normalizeCurrentUser({ username: 'dev-system-admin' }), /Invalid current user response/)
})
