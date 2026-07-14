import { HttpException, HttpStatus } from '@nestjs/common'
import { ErrorCode } from '../constants/error-codes'

export interface BusinessExceptionOptions {
  statusCode?: HttpStatus
  code: ErrorCode
  message: string
  details?: unknown[]
  logContext?: Record<string, unknown>
}

export class BusinessException extends HttpException {
  readonly code: ErrorCode
  readonly details?: unknown[]
  readonly logContext?: Record<string, unknown>

  constructor(options: BusinessExceptionOptions) {
    super(options.message, options.statusCode ?? HttpStatus.BAD_REQUEST)
    this.code = options.code
    this.details = options.details
    this.logContext = options.logContext
  }
}
