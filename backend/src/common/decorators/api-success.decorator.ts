import { SetMetadata } from '@nestjs/common'
import { ERROR_CODES, ErrorCode } from '../constants/error-codes'

export const API_SUCCESS_METADATA_KEY = 'api-success-metadata'

export interface ApiSuccessMetadata {
  code?: ErrorCode
  message?: string
}

export function ApiSuccess(metadata: ApiSuccessMetadata): MethodDecorator {
  return SetMetadata(API_SUCCESS_METADATA_KEY, {
    code: metadata.code ?? ERROR_CODES.SUCCESS,
    message: metadata.message ?? 'OK',
  })
}
