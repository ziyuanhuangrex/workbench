import assert from 'node:assert/strict'
import test from 'node:test'
import { validateFrontendEnvironment } from './runtimeConfigValidation.js'

test('accepts valid API and localStorage-compatible development configurations', () => {
  assert.equal(validateFrontendEnvironment({ VITE_APP_ENV: 'development', VITE_DATA_SOURCE: 'api', VITE_API_BASE_URL: '/api/v1', VITE_AUTH_PROVIDER: 'development', VITE_FILE_UPLOAD_MODE: 'api' }).dataSource, 'api')
  assert.equal(validateFrontendEnvironment({ VITE_APP_ENV: 'development', VITE_DATA_SOURCE: 'local', VITE_AUTH_PROVIDER: 'development', VITE_FILE_UPLOAD_MODE: 'metadata-only' }).dataSource, 'local')
})

test('accepts baidu-sso as a fail-closed production provider selection', () => {
  const config = validateFrontendEnvironment({ VITE_APP_ENV: 'production', VITE_DATA_SOURCE: 'api', VITE_API_BASE_URL: '/api/v1', VITE_AUTH_PROVIDER: 'baidu-sso', VITE_FILE_UPLOAD_MODE: 'api' })
  assert.equal(config.authProvider, 'baidu-sso')
})

test('rejects production mock API and silent local fallback', () => {
  assert.throws(() => validateFrontendEnvironment({ VITE_APP_ENV: 'production', VITE_DATA_SOURCE: 'api', VITE_API_BASE_URL: '/api/v1', VITE_ENABLE_MOCK_API: 'true' }), /VITE_ENABLE_MOCK_API/)
  assert.throws(() => validateFrontendEnvironment({ VITE_APP_ENV: 'production', VITE_DATA_SOURCE: 'local', VITE_API_BASE_URL: '/api/v1' }), /VITE_DATA_SOURCE/)
  assert.throws(() => validateFrontendEnvironment({ VITE_APP_ENV: 'production', VITE_API_BASE_URL: '/api/v1' }), /VITE_DATA_SOURCE/)
})

test('requires an API URL and rejects unsupported enum values', () => {
  assert.throws(() => validateFrontendEnvironment({ VITE_APP_ENV: 'production', VITE_DATA_SOURCE: 'api', VITE_API_BASE_URL: '' }), /VITE_API_BASE_URL/)
  assert.throws(() => validateFrontendEnvironment({ VITE_APP_ENV: 'invalid', VITE_DATA_SOURCE: 'remote', VITE_AUTH_PROVIDER: 'oidc', VITE_FILE_UPLOAD_MODE: 'magic' }), /VITE_APP_ENV[\s\S]*VITE_DATA_SOURCE[\s\S]*VITE_AUTH_PROVIDER[\s\S]*VITE_FILE_UPLOAD_MODE/)
})

test('configuration errors identify fields without echoing sensitive values', () => {
  const secret = 'https://admin:very-secret@example.internal/api'
  assert.throws(() => validateFrontendEnvironment({ VITE_APP_ENV: 'production', VITE_DATA_SOURCE: 'api', VITE_API_BASE_URL: secret }), (error) => {
    assert.equal(error.message.includes('VITE_API_BASE_URL'), true)
    assert.equal(error.message.includes('very-secret'), false)
    return true
  })
})
