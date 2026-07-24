import { HttpStatus, Injectable } from '@nestjs/common'
import type { Request } from 'express'
import { ERROR_CODES } from '../../../common/constants/error-codes'
import { BusinessException } from '../../../common/exceptions/business.exception'
import { AuthenticatedIdentity } from '../interfaces/authenticated-identity.interface'
import { AuthIdentityProvider } from '../interfaces/auth-identity-provider.interface'

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]+$/
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

@Injectable()
export class DevelopmentAuthAdapter implements AuthIdentityProvider {
  readonly provider = 'development' as const

  async authenticate(request: Request): Promise<AuthenticatedIdentity> {
    const header = request.header('x-dev-user')

    if (header === undefined) {
      throw this.missingIdentity()
    }

    const username = header.trim().toLowerCase()

    if (!username || UUID_PATTERN.test(username) || !USERNAME_PATTERN.test(username)) {
      throw this.invalidIdentity()
    }

    return {
      username,
      source: 'DEVELOPMENT',
    }
  }

  private missingIdentity(): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.UNAUTHORIZED,
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Missing authentication identity',
    })
  }

  private invalidIdentity(): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.UNAUTHORIZED,
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Invalid authentication identity',
    })
  }
}
