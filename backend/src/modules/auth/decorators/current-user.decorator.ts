import { createParamDecorator, ExecutionContext, HttpStatus } from '@nestjs/common'
import { ERROR_CODES } from '../../../common/constants/error-codes'
import { BusinessException } from '../../../common/exceptions/business.exception'
import type { CurrentUser as CurrentUserValue } from '../interfaces/current-user.interface'
import type { RequestWithCurrentUser } from '../interfaces/request-with-current-user.interface'

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): CurrentUserValue => {
  const request = context.switchToHttp().getRequest<RequestWithCurrentUser>()

  if (!request.currentUser) {
    throw new BusinessException({
      statusCode: HttpStatus.UNAUTHORIZED,
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Missing authentication identity',
    })
  }

  return request.currentUser
})
