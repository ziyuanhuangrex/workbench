import path from 'path'

const VALID_NODE_ENVS = new Set(['development', 'test', 'production'])
const VALID_LOG_LEVELS = new Set(['error', 'warn', 'log', 'debug', 'verbose'])
const VALID_AUTH_PROVIDERS = new Set(['development', 'baidu-sso'])
const VALID_STORAGE_DRIVERS = new Set(['local'])
const PLACEHOLDER = /example|placeholder|replace[-_ ]?with|change[-_ ]?me|your[-_ ]|user:password|<[^>]+>/i
const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024
const MAX_SESSION_TTL_SECONDS = 24 * 60 * 60
const MAX_OFFICE_PREVIEW_TIMEOUT_MS = 5 * 60 * 1000
const MAX_OFFICE_PREVIEW_CONCURRENCY = 8

export class ConfigurationValidationError extends Error {
  constructor(readonly issues: string[]) {
    super(`Invalid runtime configuration:\n- ${issues.join('\n- ')}`)
    this.name = 'ConfigurationValidationError'
  }
}

export function validateEnvironment(env: Record<string, unknown>): Record<string, unknown> {
  const issues: string[] = []
  const nodeEnv = text(env.NODE_ENV, 'development')
  const production = nodeEnv === 'production'

  enumValue(nodeEnv, 'NODE_ENV', VALID_NODE_ENVS, issues)
  nonEmpty(text(env.SERVICE_NAME, 'enterprise-knowledge-workbench-backend'), 'SERVICE_NAME', issues)
  nonEmpty(text(env.SERVICE_VERSION, '0.1.0'), 'SERVICE_VERSION', issues)
  integer(env.PORT ?? 3000, 'PORT', 1, 65535, issues)
  const apiPrefix = text(env.API_PREFIX, 'api/v1')
  if (!/^[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*$/.test(apiPrefix.replace(/^\/+|\/+$/g, ''))) {
    issues.push('API_PREFIX has an invalid path format')
  }
  enumValue(text(env.LOG_LEVEL, 'log'), 'LOG_LEVEL', VALID_LOG_LEVELS, issues)

  validateDatabaseUrl(env.DATABASE_URL, production, issues)
  validateCors(env.CORS_ORIGINS, production, issues)

  const authProvider = text(env.AUTH_PROVIDER, 'development')
  enumValue(authProvider, 'AUTH_PROVIDER', VALID_AUTH_PROVIDERS, issues)
  if (production && authProvider === 'development') {
    issues.push('AUTH_PROVIDER development is not allowed in production')
  }

  const storageDriver = text(env.FILE_STORAGE_DRIVER, 'local')
  enumValue(storageDriver, 'FILE_STORAGE_DRIVER', VALID_STORAGE_DRIVERS, issues)
  validateStorageRoot(env.FILE_STORAGE_LOCAL_ROOT, production, issues)
  integer(env.FILE_UPLOAD_MAX_SIZE_BYTES ?? 10 * 1024 * 1024, 'FILE_UPLOAD_MAX_SIZE_BYTES', 1, MAX_UPLOAD_BYTES, issues)
  stringList(env.FILE_UPLOAD_ALLOWED_EXTENSIONS, 'FILE_UPLOAD_ALLOWED_EXTENSIONS', 'pdf,pptx,docx,xlsx,png,jpg,jpeg,txt', issues)
  stringList(env.FILE_UPLOAD_ALLOWED_MIME_TYPES, 'FILE_UPLOAD_ALLOWED_MIME_TYPES', 'application/pdf,image/png,image/jpeg,text/plain', issues)
  integer(env.FILE_UPLOAD_SESSION_TTL_SECONDS ?? 900, 'FILE_UPLOAD_SESSION_TTL_SECONDS', 1, MAX_SESSION_TTL_SECONDS, issues)
  validateOfficePreview(env, production, issues)

  if (issues.length) throw new ConfigurationValidationError(issues)
  return env
}

export function getSafeConfigurationSummary(env: Record<string, unknown>) {
  return {
    nodeEnv: text(env.NODE_ENV, 'development'),
    port: Number(env.PORT ?? 3000),
    apiPrefix: text(env.API_PREFIX, 'api/v1').replace(/^\/+|\/+$/g, ''),
    corsOriginCount: splitList(env.CORS_ORIGINS, 'http://localhost:5173').length,
    authProvider: text(env.AUTH_PROVIDER, 'development'),
    storageDriver: text(env.FILE_STORAGE_DRIVER, 'local'),
  }
}

function validateDatabaseUrl(value: unknown, required: boolean, issues: string[]): void {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) {
    if (required) issues.push('DATABASE_URL is required in production')
    return
  }
  try {
    const url = new URL(raw)
    if (!['postgresql:', 'postgres:'].includes(url.protocol) || !url.hostname || !url.username || !url.pathname.slice(1)) {
      issues.push('DATABASE_URL must be a PostgreSQL URL with host, user and database name')
    }
    if (required && (!url.password || PLACEHOLDER.test(decodeURIComponent(url.password)) || PLACEHOLDER.test(decodeURIComponent(url.username)))) {
      issues.push('DATABASE_URL contains a missing or example placeholder credential')
    }
  } catch {
    issues.push('DATABASE_URL must be a valid PostgreSQL URL')
  }
}

function validateCors(value: unknown, required: boolean, issues: string[]): void {
  const raw = typeof value === 'string' ? value : ''
  if (required && !raw.trim()) {
    issues.push('CORS_ORIGINS is required in production')
    return
  }
  const origins = splitList(value, required ? '' : 'http://localhost:5173')
  if (!origins.length) issues.push('CORS_ORIGINS must contain at least one origin')
  origins.forEach((origin) => {
    if (origin === '*') { issues.push('CORS_ORIGINS wildcard is not allowed'); return }
    try {
      const url = new URL(origin)
      if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password || url.pathname !== '/' || url.search || url.hash || url.origin !== origin) {
        issues.push('CORS_ORIGINS entries must be complete HTTP(S) origins without path, query or fragment')
      }
    } catch {
      issues.push('CORS_ORIGINS contains an invalid origin')
    }
  })
}

function validateStorageRoot(value: unknown, required: boolean, issues: string[]): void {
  const root = typeof value === 'string' && value.trim() ? value.trim() : required ? '' : './var/uploads'
  if (!root) { issues.push('FILE_STORAGE_LOCAL_ROOT is required for local storage in production'); return }
  const resolved = path.resolve(root)
  const home = process.env.HOME ? path.resolve(process.env.HOME) : ''
  if (resolved === path.parse(resolved).root || (home && resolved === home)) {
    issues.push('FILE_STORAGE_LOCAL_ROOT points to a dangerous broad directory')
  }
  if (required && PLACEHOLDER.test(root)) issues.push('FILE_STORAGE_LOCAL_ROOT contains an example placeholder')
}

function validateOfficePreview(env: Record<string, unknown>, production: boolean, issues: string[]): void {
  const converterPath = typeof env.OFFICE_PREVIEW_CONVERTER_PATH === 'string'
    ? env.OFFICE_PREVIEW_CONVERTER_PATH.trim()
    : ''
  const cacheRoot = text(env.OFFICE_PREVIEW_CACHE_ROOT, './var/previews')
  const uploadRoot = text(env.FILE_STORAGE_LOCAL_ROOT, './var/uploads')

  if (converterPath) {
    if (!path.isAbsolute(converterPath)) issues.push('OFFICE_PREVIEW_CONVERTER_PATH must be an absolute path')
    if (PLACEHOLDER.test(converterPath)) issues.push('OFFICE_PREVIEW_CONVERTER_PATH contains an example placeholder')
  }
  if (production && converterPath && !path.isAbsolute(cacheRoot)) {
    issues.push('OFFICE_PREVIEW_CACHE_ROOT must be an absolute path when Office preview is configured in production')
  }
  validateSafeDirectory(cacheRoot, 'OFFICE_PREVIEW_CACHE_ROOT', issues)
  if (path.resolve(cacheRoot) === path.resolve(uploadRoot)) {
    issues.push('OFFICE_PREVIEW_CACHE_ROOT must be separate from FILE_STORAGE_LOCAL_ROOT')
  }
  integer(env.OFFICE_PREVIEW_TIMEOUT_MS ?? 30_000, 'OFFICE_PREVIEW_TIMEOUT_MS', 1000, MAX_OFFICE_PREVIEW_TIMEOUT_MS, issues)
  integer(env.OFFICE_PREVIEW_MAX_SOURCE_SIZE_BYTES ?? 10 * 1024 * 1024, 'OFFICE_PREVIEW_MAX_SOURCE_SIZE_BYTES', 1, MAX_UPLOAD_BYTES, issues)
  integer(env.OFFICE_PREVIEW_MAX_OUTPUT_SIZE_BYTES ?? 50 * 1024 * 1024, 'OFFICE_PREVIEW_MAX_OUTPUT_SIZE_BYTES', 1, MAX_UPLOAD_BYTES, issues)
  integer(env.OFFICE_PREVIEW_MAX_CONCURRENT_CONVERSIONS ?? 2, 'OFFICE_PREVIEW_MAX_CONCURRENT_CONVERSIONS', 1, MAX_OFFICE_PREVIEW_CONCURRENCY, issues)
  nonEmpty(text(env.OFFICE_PREVIEW_CONVERTER_SCHEMA_VERSION, 'libreoffice-pdf-v1'), 'OFFICE_PREVIEW_CONVERTER_SCHEMA_VERSION', issues)
}

function validateSafeDirectory(value: string, name: string, issues: string[]): void {
  const resolved = path.resolve(value)
  const home = process.env.HOME ? path.resolve(process.env.HOME) : ''
  if (resolved === path.parse(resolved).root || (home && resolved === home)) {
    issues.push(`${name} points to a dangerous broad directory`)
  }
}

function text(value: unknown, fallback: string): string { return typeof value === 'string' && value.trim() ? value.trim() : fallback }
function enumValue(value: string, name: string, allowed: Set<string>, issues: string[]): void {
  if (!allowed.has(value)) issues.push(`${name} has an unsupported value; allowed: ${[...allowed].join(', ')}`)
}
function nonEmpty(value: string, name: string, issues: string[]): void { if (!value) issues.push(`${name} is required`) }
function integer(value: unknown, name: string, min: number, max: number, issues: string[]): void {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : Number.NaN
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) issues.push(`${name} must be an integer between ${min} and ${max}`)
}
function splitList(value: unknown, fallback: string): string[] {
  return String(value ?? fallback).split(',').map((item) => item.trim()).filter(Boolean)
}
function stringList(value: unknown, name: string, fallback: string, issues: string[]): void {
  if (!splitList(value, fallback).length) issues.push(`${name} must be a non-empty comma-separated list`)
}
