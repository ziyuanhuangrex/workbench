import { HttpStatus, Injectable } from '@nestjs/common'
import type { Request } from 'express'
import { ERROR_CODES } from '../../../common/constants/error-codes'
import { BusinessException } from '../../../common/exceptions/business.exception'
import type { AuthenticatedIdentity } from '../interfaces/authenticated-identity.interface'
import type { AuthIdentityProvider } from '../interfaces/auth-identity-provider.interface'

/**
 * Fail-closed boundary for the future Baidu SSO integration. No request value is
 * trusted until the issuer/protocol and cryptographic verification contract is
 * supplied and implemented.
 */
@Injectable()
export class BaiduSsoAuthAdapter implements AuthIdentityProvider {
  readonly provider = 'baidu-sso' as const

  async authenticate(request: Request): Promise<AuthenticatedIdentity> {
    void request
    throw new BusinessException({
      statusCode: HttpStatus.UNAUTHORIZED,
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Baidu SSO authentication adapter is not configured',
    })
  }
}
