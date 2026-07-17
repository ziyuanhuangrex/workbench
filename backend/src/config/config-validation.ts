const VALID_LOG_LEVELS = new Set(['error', 'warn', 'log', 'debug', 'verbose'])
const VALID_AUTH_PROVIDERS = new Set(['development', 'baidu-sso'])
const VALID_STORAGE_DRIVERS = new Set(['local'])

function requireString(value: unknown, fieldName: string): void {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Invalid configuration: ${fieldName} must be a non-empty string`)
  }
}

function requirePort(value: unknown): void {
  const port = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN

  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('Invalid configuration: PORT must be an integer between 1 and 65535')
  }
}

function requireStringList(value: unknown, fieldName: string): void {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !item.trim())) {
    throw new Error(`Invalid configuration: ${fieldName} must be a comma-separated string list`)
  }
}

function requirePositiveInteger(value: unknown, fieldName: string): void {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid configuration: ${fieldName} must be a positive integer`)
  }
}

export function validateEnvironment(env: Record<string, unknown>): Record<string, unknown> {
  requireString(String(env.NODE_ENV ?? 'development'), 'NODE_ENV')
  requireString(String(env.SERVICE_NAME ?? 'enterprise-knowledge-workbench-backend'), 'SERVICE_NAME')
  requireString(String(env.SERVICE_VERSION ?? '0.1.0'), 'SERVICE_VERSION')
  requirePort(env.PORT ?? 3000)
  requireString(String(env.API_PREFIX ?? 'api/v1'), 'API_PREFIX')
  requireStringList(String(env.CORS_ORIGINS ?? 'http://localhost:5173').split(','), 'CORS_ORIGINS')

  if (!VALID_LOG_LEVELS.has(String(env.LOG_LEVEL ?? 'log'))) {
    throw new Error('Invalid configuration: LOG_LEVEL must be one of error, warn, log, debug, verbose')
  }

  if (env.DATABASE_URL !== undefined && typeof env.DATABASE_URL !== 'string') {
    throw new Error('Invalid configuration: DATABASE_URL must be a string when provided')
  }

  if (!VALID_AUTH_PROVIDERS.has(String(env.AUTH_PROVIDER ?? 'development'))) {
    throw new Error('Invalid configuration: AUTH_PROVIDER must be one of development, baidu-sso')
  }

  if (!VALID_STORAGE_DRIVERS.has(String(env.FILE_STORAGE_DRIVER ?? 'local'))) {
    throw new Error('Invalid configuration: FILE_STORAGE_DRIVER must be local')
  }

  requireString(String(env.FILE_STORAGE_LOCAL_ROOT ?? './var/uploads'), 'FILE_STORAGE_LOCAL_ROOT')
  requirePositiveInteger(env.FILE_UPLOAD_MAX_SIZE_BYTES ?? 10 * 1024 * 1024, 'FILE_UPLOAD_MAX_SIZE_BYTES')
  requireStringList(String(env.FILE_UPLOAD_ALLOWED_EXTENSIONS ?? 'pdf,pptx,docx,xlsx,png,jpg,jpeg,txt').split(','), 'FILE_UPLOAD_ALLOWED_EXTENSIONS')
  requireStringList(
    String(
      env.FILE_UPLOAD_ALLOWED_MIME_TYPES ??
        'application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/png,image/jpeg,text/plain',
    ).split(','),
    'FILE_UPLOAD_ALLOWED_MIME_TYPES',
  )
  requirePositiveInteger(env.FILE_UPLOAD_SESSION_TTL_SECONDS ?? 900, 'FILE_UPLOAD_SESSION_TTL_SECONDS')

  return env
}
