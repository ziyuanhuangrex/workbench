import os from 'os'
import { ConfigurationValidationError, validateEnvironment } from './config-validation'
import { runConfigurationCheck } from './config-check'

const productionEnv = {
  NODE_ENV: 'production', PORT: '3000', API_PREFIX: 'api/v1', SERVICE_NAME: 'workbench', SERVICE_VERSION: '1.0.0',
  LOG_LEVEL: 'log', DATABASE_URL: 'postgresql://app:safe-random-credential@db.internal:5432/workbench?schema=public',
  CORS_ORIGINS: 'https://workbench.internal', AUTH_PROVIDER: 'baidu-sso', FILE_STORAGE_DRIVER: 'local',
  FILE_STORAGE_LOCAL_ROOT: '/srv/workbench/uploads', FILE_UPLOAD_MAX_SIZE_BYTES: '52428800',
  FILE_UPLOAD_SESSION_TTL_SECONDS: '900',
}

describe('runtime configuration validation', () => {
  it('accepts valid development and production configurations', () => {
    expect(validateEnvironment({ NODE_ENV: 'development' })).toBeDefined()
    expect(validateEnvironment(productionEnv)).toBe(productionEnv)
  })

  it('reports all missing production requirements together', () => {
    expect(() => validateEnvironment({ NODE_ENV: 'production' })).toThrow(/DATABASE_URL[\s\S]*CORS_ORIGINS[\s\S]*AUTH_PROVIDER[\s\S]*FILE_STORAGE_LOCAL_ROOT/)
  })

  it.each([['PORT', '0'], ['PORT', '1.5'], ['FILE_UPLOAD_MAX_SIZE_BYTES', '0'], ['FILE_UPLOAD_MAX_SIZE_BYTES', '1073741825'], ['FILE_UPLOAD_SESSION_TTL_SECONDS', '0'], ['FILE_UPLOAD_SESSION_TTL_SECONDS', '86401']])('rejects invalid bounded integer %s=%s', (name, value) => {
    expect(() => validateEnvironment({ ...productionEnv, [name]: value })).toThrow(name)
  })

  it('rejects malformed and placeholder database URLs without leaking credentials', () => {
    expect(() => validateEnvironment({ ...productionEnv, DATABASE_URL: 'mysql://db/workbench' })).toThrow(/DATABASE_URL/)
    const secret = 'replace-with-super-secret'
    expect(() => validateEnvironment({ ...productionEnv, DATABASE_URL: `postgresql://app:${secret}@db.internal:5432/workbench` })).toThrow(ConfigurationValidationError)
    try { validateEnvironment({ ...productionEnv, DATABASE_URL: `postgresql://app:${secret}@db.internal:5432/workbench` }) } catch (error) {
      expect((error as Error).message).not.toContain(secret)
      expect((error as Error).message).not.toContain('postgresql://')
    }
  })

  it.each(['https://example.internal/path', 'https://example.internal?x=1', 'https://example.internal/#fragment', '*', 'not-an-origin'])('rejects invalid CORS origin %s', (origin) => {
    expect(() => validateEnvironment({ ...productionEnv, CORS_ORIGINS: origin })).toThrow(/CORS_ORIGINS/)
  })

  it('rejects unsupported enums and dangerous storage roots', () => {
    expect(() => validateEnvironment({ ...productionEnv, AUTH_PROVIDER: 'magic', FILE_STORAGE_DRIVER: 's3' })).toThrow(/AUTH_PROVIDER[\s\S]*FILE_STORAGE_DRIVER/)
    expect(() => validateEnvironment({ ...productionEnv, FILE_STORAGE_LOCAL_ROOT: '/' })).toThrow(/FILE_STORAGE_LOCAL_ROOT/)
    expect(() => validateEnvironment({ ...productionEnv, FILE_STORAGE_LOCAL_ROOT: os.homedir() })).toThrow(/FILE_STORAGE_LOCAL_ROOT/)
  })

  it('validates Office preview paths and bounded resource settings', () => {
    expect(validateEnvironment({
      ...productionEnv,
      OFFICE_PREVIEW_CONVERTER_PATH: '/opt/libreoffice/program/soffice',
      OFFICE_PREVIEW_CACHE_ROOT: '/var/cache/workbench/previews',
    })).toBeDefined()
    expect(() => validateEnvironment({
      ...productionEnv,
      OFFICE_PREVIEW_CONVERTER_PATH: 'soffice',
      OFFICE_PREVIEW_CACHE_ROOT: productionEnv.FILE_STORAGE_LOCAL_ROOT,
      OFFICE_PREVIEW_TIMEOUT_MS: '999999',
      OFFICE_PREVIEW_MAX_CONCURRENT_CONVERSIONS: '9',
    })).toThrow(/OFFICE_PREVIEW_CONVERTER_PATH[\s\S]*OFFICE_PREVIEW_CACHE_ROOT[\s\S]*OFFICE_PREVIEW_TIMEOUT_MS[\s\S]*OFFICE_PREVIEW_MAX_CONCURRENT_CONVERSIONS/)
  })

  it('config check returns success or failure without exposing secrets', () => {
    const success: string[] = []
    expect(runConfigurationCheck(productionEnv, (message) => success.push(message))).toBe(0)
    expect(success.join(' ')).toMatch(/validation passed.*corsOriginCount/)
    expect(success.join(' ')).not.toContain('postgresql://')
    const failure: string[] = []
    expect(runConfigurationCheck({ ...productionEnv, PORT: 'bad' }, (message) => failure.push(message))).toBe(1)
    expect(failure.join(' ')).toContain('PORT')
  })
})
