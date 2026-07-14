import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common'
import type { Response } from 'express'
import { ERROR_CODES, ErrorCode } from '../constants/error-codes'
import { BusinessException } from '../exceptions/business.exception'
import { ApiErrorResponse } from '../response/api-response'
import type { RequestWithId } from '../types/request-with-id'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'

interface ErrorShape {
  statusCode: number
  code: ErrorCode
  message: string
  details?: unknown[]
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: BackendLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const httpContext = host.switchToHttp()
    const request = httpContext.getRequest<RequestWithId>()
    const response = httpContext.getResponse<Response>()
    const errorShape = this.resolveErrorShape(exception)

    this.logger.error(
      JSON.stringify({
        requestId: request.requestId,
        method: request.method,
        path: request.path,
        statusCode: errorShape.statusCode,
        errorCode: errorShape.code,
      }),
      exception instanceof Error ? exception.stack : undefined,
      'Exception',
    )

    const body: ApiErrorResponse = {
      success: false,
      code: errorShape.code,
      message: errorShape.message,
      requestId: request.requestId ?? '',
      timestamp: new Date().toISOString(),
      path: request.path,
    }

    if (errorShape.details && errorShape.details.length > 0) {
      body.details = errorShape.details
    }

    response.status(errorShape.statusCode).json(body)
  }

  private resolveErrorShape(exception: unknown): ErrorShape {
    if (exception instanceof BusinessException) {
      return {
        statusCode: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        details: exception.details,
      }
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus()
      const response = exception.getResponse()
      const details = this.extractDetails(response)

      return {
        statusCode,
        code: this.mapStatusToErrorCode(statusCode),
        message: this.mapStatusToMessage(statusCode),
        details,
      }
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Internal server error',
    }
  }

  private extractDetails(response: string | object): unknown[] | undefined {
    if (typeof response === 'string') {
      return undefined
    }

    const candidate = response as { details?: unknown[]; message?: unknown }

    if (Array.isArray(candidate.details)) {
      return candidate.details
    }

    if (Array.isArray(candidate.message)) {
      return candidate.message
    }

    return undefined
  }

  private mapStatusToErrorCode(statusCode: number): ErrorCode {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return ERROR_CODES.BAD_REQUEST
      case HttpStatus.UNAUTHORIZED:
        return ERROR_CODES.UNAUTHORIZED
      case HttpStatus.FORBIDDEN:
        return ERROR_CODES.FORBIDDEN
      case HttpStatus.NOT_FOUND:
        return ERROR_CODES.NOT_FOUND
      case HttpStatus.CONFLICT:
        return ERROR_CODES.CONFLICT
      case HttpStatus.TOO_MANY_REQUESTS:
        return ERROR_CODES.TOO_MANY_REQUESTS
      case HttpStatus.SERVICE_UNAVAILABLE:
        return ERROR_CODES.SERVICE_UNAVAILABLE
      default:
        return ERROR_CODES.INTERNAL_ERROR
    }
  }

  private mapStatusToMessage(statusCode: number): string {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'Bad request'
      case HttpStatus.UNAUTHORIZED:
        return 'Unauthorized'
      case HttpStatus.FORBIDDEN:
        return 'Forbidden'
      case HttpStatus.NOT_FOUND:
        return 'Resource not found'
      case HttpStatus.CONFLICT:
        return 'Resource conflict'
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'Too many requests'
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'Service unavailable'
      default:
        return 'Internal server error'
    }
  }
}
