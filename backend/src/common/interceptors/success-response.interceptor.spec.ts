import { of } from 'rxjs'
import { ERROR_CODES } from '../constants/error-codes'
import { SuccessResponseInterceptor } from './success-response.interceptor'

describe('SuccessResponseInterceptor', () => {
  it('wraps controller data in a success response', (done) => {
    const interceptor = new SuccessResponseInterceptor({
      get: () => undefined,
    } as never)
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          path: '/api/v1/system/ping',
          requestId: 'unit-request',
        }),
        getResponse: () => ({
          statusCode: 200,
        }),
      }),
      getHandler: () => undefined,
    } as never

    interceptor.intercept(context, { handle: () => of({ message: 'pong' }) }).subscribe((result) => {
      const body = result as Record<string, unknown>

      expect(body).toMatchObject({
        success: true,
        code: ERROR_CODES.SUCCESS,
        message: 'OK',
        data: { message: 'pong' },
        requestId: 'unit-request',
      })
      expect(body.timestamp).toBeDefined()
      done()
    })
  })
})
