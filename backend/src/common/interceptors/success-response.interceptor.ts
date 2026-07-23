import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { Observable, map } from 'rxjs'
import { ERROR_CODES } from '../constants/error-codes'
import { API_SUCCESS_METADATA_KEY, ApiSuccessMetadata } from '../decorators/api-success.decorator'
import { ApiSuccessResponse } from '../response/api-response'
import type { RequestWithId } from '../types/request-with-id'

@Injectable()
export class SuccessResponseInterceptor<TData> implements NestInterceptor<TData, TData | ApiSuccessResponse<TData>> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler<TData>): Observable<TData | ApiSuccessResponse<TData>> {
    const httpContext = context.switchToHttp()
    const request = httpContext.getRequest<RequestWithId>()
    const response = httpContext.getResponse()

    if (request.path === '/health' || request.path === '/health/ready') {
      return next.handle()
    }

    return next.handle().pipe(
      map((data) => {
        if (response.statusCode === 204) {
          return data
        }

        const metadata =
          this.reflector.get<ApiSuccessMetadata>(API_SUCCESS_METADATA_KEY, context.getHandler()) ?? {}

        return {
          success: true,
          code: metadata.code ?? ERROR_CODES.SUCCESS,
          message: metadata.message ?? 'OK',
          data,
          requestId: request.requestId ?? '',
          timestamp: new Date().toISOString(),
        }
      }),
    )
  }
}
