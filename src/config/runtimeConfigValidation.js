const PLACEHOLDER = /example|placeholder|replace[-_ ]?with|change[-_ ]?me|<[^>]+>/i
const ENVIRONMENTS = new Set(['development', 'test', 'production'])
const DATA_SOURCES = new Set(['api', 'local'])
const AUTH_PROVIDERS = new Set(['development', 'baidu-sso'])
const UPLOAD_MODES = new Set(['api', 'server', 'metadata-only'])

export function validateFrontendEnvironment(env = {}) {
  const issues = []
  const appEnv = read(env.VITE_APP_ENV, env.MODE || 'development')
  const production = appEnv === 'production' || env.PROD === true
  const dataSource = read(env.VITE_DATA_SOURCE, production ? '' : 'local')
  const authProvider = read(env.VITE_AUTH_PROVIDER, 'development')
  const uploadMode = read(env.VITE_FILE_UPLOAD_MODE, 'metadata-only')
  const apiBaseUrl = read(env.VITE_API_BASE_URL, production ? '' : '/api/v1')

  allowed(appEnv, 'VITE_APP_ENV', ENVIRONMENTS, issues)
  allowed(dataSource, 'VITE_DATA_SOURCE', DATA_SOURCES, issues)
  allowed(authProvider, 'VITE_AUTH_PROVIDER', AUTH_PROVIDERS, issues)
  allowed(uploadMode, 'VITE_FILE_UPLOAD_MODE', UPLOAD_MODES, issues)

  if (dataSource === 'api') validateApiBaseUrl(apiBaseUrl, production, issues)
  if (production && dataSource !== 'api') issues.push('VITE_DATA_SOURCE must be api in production')
  if (production && readBoolean(env.VITE_ENABLE_MOCK_API, false)) issues.push('VITE_ENABLE_MOCK_API must be false in production')
  if (production && PLACEHOLDER.test(apiBaseUrl)) issues.push('VITE_API_BASE_URL contains an example placeholder')

  if (issues.length) throw new Error(`Invalid frontend configuration:\n- ${issues.join('\n- ')}`)
  return { appEnv, production, dataSource, authProvider, uploadMode, apiBaseUrl }
}

function validateApiBaseUrl(value, production, issues) {
  if (!value) { issues.push('VITE_API_BASE_URL is required in API mode'); return }
  if (value.startsWith('/')) {
    if (!/^\/[A-Za-z0-9._~/-]+$/.test(value)) issues.push('VITE_API_BASE_URL has an invalid relative URL format')
    return
  }
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) {
      issues.push('VITE_API_BASE_URL must be a safe HTTP(S) URL or root-relative path')
    }
    if (production && url.protocol !== 'https:') issues.push('VITE_API_BASE_URL must use HTTPS when absolute in production')
  } catch {
    issues.push('VITE_API_BASE_URL must be a valid URL or root-relative path')
  }
}

function read(value, fallback = '') { return String(value ?? fallback).trim() || fallback }
function readBoolean(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  return String(value).toLowerCase() === 'true'
}
function allowed(value, name, values, issues) {
  if (!values.has(value)) issues.push(`${name} has an unsupported value`)
}
