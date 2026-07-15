import { readOptionalString } from '../config-reader'

export interface DatabaseConfig {
  url?: string
}

export function loadDatabaseConfig(env: NodeJS.ProcessEnv): DatabaseConfig {
  return {
    url: readOptionalString(env.DATABASE_URL),
  }
}
