import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiForbiddenError, ApiNetworkError, ApiUnauthorizedError } from '../api/apiErrors.js'
import { AUTH_STATUS } from './authStatus.js'
import { getInitialAuthState, mapAuthError } from './authStateUtils.js'

test('localStorage data source starts authenticated with local demo user', () => {
  const state = getInitialAuthState({
    apiMode: false,
    configurationError: '',
  })

  assert.equal(state.status, AUTH_STATUS.AUTHENTICATED)
  assert.equal(state.currentUser.username, 'local-demo-user')
  assert.equal(state.currentUser.authenticationSource, 'LOCAL')
})

test('api data source starts idle before /auth/me initialization', () => {
  const state = getInitialAuthState({
    apiMode: true,
    configurationError: '',
  })

  assert.equal(state.status, AUTH_STATUS.IDLE)
  assert.equal(state.currentUser, null)
})

test('configuration error blocks initialization safely', () => {
  const state = getInitialAuthState({
    apiMode: true,
    configurationError: '生产环境禁止使用开发身份认证。',
  })

  assert.equal(state.status, AUTH_STATUS.ERROR)
  assert.equal(state.currentUser, null)
  assert.match(state.error, /禁止/)
})

test('maps unauthorized, forbidden and network errors to distinct auth states', () => {
  assert.deepEqual(mapAuthError(new ApiUnauthorizedError()), {
    status: AUTH_STATUS.UNAUTHORIZED,
    error: '身份验证失败，请检查开发认证配置。',
  })
  assert.deepEqual(mapAuthError(new ApiForbiddenError()), {
    status: AUTH_STATUS.FORBIDDEN,
    error: '当前开发账号已被禁用或锁定。',
  })
  assert.deepEqual(mapAuthError(new ApiNetworkError()), {
    status: AUTH_STATUS.ERROR,
    error: '暂时无法连接后端服务，请检查服务是否启动。',
  })
})
