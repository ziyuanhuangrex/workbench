import { normalizeApiPrefix, readNumber, readString } from '../config-reader'

export interface ServerConfig {
  port: number
  apiPrefix: string
}

export function loadServerConfig(env: NodeJS.ProcessEnv): ServerConfig {
  return {
    port: readNumber(env.PORT, 3000),
    apiPrefix: normalizeApiPrefix(readString(env.API_PREFIX, 'api/v1')),
  }
}
