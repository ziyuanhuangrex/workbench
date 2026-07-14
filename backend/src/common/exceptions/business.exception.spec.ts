import { HttpStatus } from '@nestjs/common'
import { ERROR_CODES } from '../constants/error-codes'
import { BusinessException } from './business.exception'

describe('BusinessException', () => {
  it('stores stable business error fields', () => {
    const exception = new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Conflict happened',
      details: [{ field: 'name' }],
      logContext: { source: 'unit-test' },
    })

    expect(exception.getStatus()).toBe(HttpStatus.CONFLICT)
    expect(exception.code).toBe(ERROR_CODES.CONFLICT)
    expect(exception.message).toBe('Conflict happened')
    expect(exception.details).toEqual([{ field: 'name' }])
    expect(exception.logContext).toEqual({ source: 'unit-test' })
  })
})
