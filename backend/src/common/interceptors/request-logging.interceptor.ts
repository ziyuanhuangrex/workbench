import { CallHandler, ExecutionContext, HttpException, Injectable, NestInterceptor } from '@nestjs/common'
import { Observable, catchError, tap, throwError } from 'rxjs'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import type { RequestWithId } from '../types/request-with-id'

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: BackendLoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp()
    const request = httpContext.getRequest<RequestWithId>()
    const response = httpContext.getResponse()
    const startedAt = Date.now()

    return next.handle().pipe(
      tap(() => {
        this.logRequest(request, response.statusCode, Date.now() - startedAt)
      }),
      catchError((error: unknown) => {
        const statusCode = error instanceof HttpException ? error.getStatus() : 500
        this.logRequest(request, statusCode, Date.now() - startedAt)
        return throwError(() => error)
      }),
    )
  }

  private logRequest(request: RequestWithId, statusCode: number, durationMs: number): void {
    this.logger.log(
      JSON.stringify({
        requestId: request.requestId,
        method: request.method,
        path: request.path,
        statusCode,
        durationMs,
      }),
      'Request',
    )
  }
}
