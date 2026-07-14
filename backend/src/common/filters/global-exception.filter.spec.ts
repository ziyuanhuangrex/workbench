import { ArgumentsHost } from '@nestjs/common'
import { GlobalExceptionFilter } from './global-exception.filter'

describe('GlobalExceptionFilter', () => {
  it('does not expose unknown exception messages or stack traces', () => {
    const json = jest.fn()
    const status = jest.fn(() => ({ json }))
    const filter = new GlobalExceptionFilter({
      error: jest.fn(),
    } as never)
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({
          requestId: 'unit-request',
          method: 'GET',
          path: '/api/v1/system/unknown',
        }),
        getResponse: () => ({
          status,
        }),
      }),
    } as unknown as ArgumentsHost

    filter.catch(new Error('secret internal failure'), host)

    expect(status).toHaveBeenCalledWith(500)
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
        requestId: 'unit-request',
      }),
    )
    expect(JSON.stringify(json.mock.calls[0][0])).not.toContain('secret internal failure')
    expect(JSON.stringify(json.mock.calls[0][0])).not.toContain('stack')
  })
})
