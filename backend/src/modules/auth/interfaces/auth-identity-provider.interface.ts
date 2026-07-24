import type { Request } from 'express'
import type { AuthenticatedIdentity } from './authenticated-identity.interface'

export interface AuthIdentityProvider {
  readonly provider: 'development' | 'baidu-sso'
  authenticate(request: Request): Promise<AuthenticatedIdentity>
}
