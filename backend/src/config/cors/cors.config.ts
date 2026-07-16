import { readList } from '../config-reader'

export interface CorsConfig {
  origins: string[]
  allowedHeaders: string[]
}

export function loadCorsConfig(env: NodeJS.ProcessEnv): CorsConfig {
  return {
    origins: readList(env.CORS_ORIGINS, ['http://localhost:5173']),
    allowedHeaders: ['Content-Type', 'Accept', 'x-dev-user', 'x-request-id'],
  }
}
