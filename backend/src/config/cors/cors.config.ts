import { readList } from '../config-reader'

export interface CorsConfig {
  origins: string[]
}

export function loadCorsConfig(env: NodeJS.ProcessEnv): CorsConfig {
  return {
    origins: readList(env.CORS_ORIGINS, ['http://localhost:5173']),
  }
}
