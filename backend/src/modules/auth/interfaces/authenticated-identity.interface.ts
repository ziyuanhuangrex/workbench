export interface AuthenticatedIdentity {
  externalId?: string
  username?: string
  source: 'DEVELOPMENT' | 'BAIDU_SSO' | 'INTERNAL_GATEWAY'
}
