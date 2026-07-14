import type { ErrorCode } from '../constants/error-codes'

export interface ApiSuccessResponse<TData> {
  success: true
  code: ErrorCode
  message: string
  data: TData
  requestId: string
  timestamp: string
}

export interface ApiErrorResponse {
  success: false
  code: ErrorCode
  message: string
  details?: unknown[]
  requestId: string
  timestamp: string
  path: string
}
