import test from 'node:test'
import assert from 'node:assert/strict'
import { createAuthConfig } from './authConfig.js'

test('development provider is allowed in development and api mode can send development header', () => {
  const config = createAuthConfig({
    env: 'development',
    isProduction: false,
    authProvider: 'development',
    devUsername: 'dev-system-admin',
    dataSource: 'api',
  })

  assert.equal(config.developmentIdentityEnabled, true)
  assert.equal(config.canSendDevelopmentHeader, true)
  assert.equal(config.configurationError, '')
})

test('development provider is allowed in test environment', () => {
  const config = createAuthConfig({
    env: 'test',
    isProduction: false,
    authProvider: 'development',
    devUsername: 'dev-system-admin',
    dataSource: 'api',
  })

  assert.equal(config.developmentIdentityEnabled, true)
})

test('production disables development identity and header sending', () => {
  const config = createAuthConfig({
    env: 'production',
    isProduction: true,
    authProvider: 'development',
    devUsername: 'dev-system-admin',
    dataSource: 'api',
  })

  assert.equal(config.developmentIdentityEnabled, false)
  assert.equal(config.canSendDevelopmentHeader, false)
  assert.match(config.configurationError, /禁止/)
})

test('unsupported provider returns a configuration error without creating token concepts', () => {
  const config = createAuthConfig({
    env: 'development',
    isProduction: false,
    authProvider: 'jwt',
    devUsername: 'dev-system-admin',
    dataSource: 'api',
  })

  assert.equal(config.developmentIdentityEnabled, false)
  assert.match(config.configurationError, /暂不支持/)
  assert.equal(Object.hasOwn(config, 'token'), false)
  assert.equal(Object.hasOwn(config, 'jwt'), false)
})

test('local data source does not send development header even when development identity is enabled', () => {
  const config = createAuthConfig({
    env: 'development',
    isProduction: false,
    authProvider: 'development',
    devUsername: 'dev-system-admin',
    dataSource: 'local',
  })

  assert.equal(config.developmentIdentityEnabled, true)
  assert.equal(config.canSendDevelopmentHeader, false)
})
