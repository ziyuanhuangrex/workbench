import type { Request } from 'express'
import type { AuthenticatedIdentity } from './authenticated-identity.interface'

export interface AuthIdentityProvider {
  extractIdentity(request: Request): Promise<AuthenticatedIdentity>
}
