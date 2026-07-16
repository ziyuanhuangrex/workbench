import { readString } from '../config-reader'

export type AuthProvider = 'development' | 'baidu-sso'

export interface AuthConfig {
  provider: AuthProvider
}

export function loadAuthConfig(env: NodeJS.ProcessEnv): AuthConfig {
  return {
    provider: readString(env.AUTH_PROVIDER, 'development') as AuthProvider,
  }
}
