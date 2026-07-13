/**
 * ------------------------------------------------------------------
 * File Name   : repositoryError.js
 * Module      : Error Layer
 * Description : 定义仓储层统一错误码。
 * Responsibilities :
 *   - 维护 storage、package、file、product 和 API 错误码。
 *   - 为 Service 层转换用户可读错误提供稳定标识。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可扩展为带 severity、retryable 的错误对象。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export const REPOSITORY_ERROR_CODES = {
  STORAGE_READ_FAILED: 'STORAGE_READ_FAILED',
  STORAGE_WRITE_FAILED: 'STORAGE_WRITE_FAILED',
  PACKAGE_NOT_FOUND: 'PACKAGE_NOT_FOUND',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  PRODUCT_NOT_FOUND: 'PRODUCT_NOT_FOUND',
  DUPLICATE_PACKAGE: 'DUPLICATE_PACKAGE',
  INVALID_PACKAGE: 'INVALID_PACKAGE',
  API_NOT_CONFIGURED: 'API_NOT_CONFIGURED',
}

export function repositoryFailure(code, error, data = null) {
  return {
    success: false,
    code,
    error,
    data,
  }
}

export function repositorySuccess(data) {
  return {
    success: true,
    data,
  }
}
