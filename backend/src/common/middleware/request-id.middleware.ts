import { Injectable, NestMiddleware } from '@nestjs/common'
import type { NextFunction, Response } from 'express'
import type { RequestWithId } from '../types/request-with-id'
import { resolveRequestId } from '../utils/request-id.util'

export const REQUEST_ID_HEADER = 'x-request-id'

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(request: RequestWithId, response: Response, next: NextFunction): void {
    const requestId = resolveRequestId(request.header(REQUEST_ID_HEADER))

    request.requestId = requestId
    response.setHeader(REQUEST_ID_HEADER, requestId)

    next()
  }
}
