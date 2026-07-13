/**
 * ------------------------------------------------------------------
 * File Name   : serviceError.js
 * Module      : Error Layer
 * Description : 定义 Service 层业务错误码。
 * Responsibilities :
 *   - 区分无效知识包、重复知识包和资源不存在等业务错误。
 *   - 为页面保留可读 error 文案。
 *   - 避免直接暴露底层异常对象。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可接入统一 toast、日志和监控上报。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export const SERVICE_ERROR_CODES = {
  INVALID_PACKAGE: 'INVALID_PACKAGE',
  DUPLICATE_PACKAGE: 'DUPLICATE_PACKAGE',
  PACKAGE_NOT_FOUND: 'PACKAGE_NOT_FOUND',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  PRODUCT_NOT_FOUND: 'PRODUCT_NOT_FOUND',
}

export function serviceFailure(code, error, data = null) {
  return {
    success: false,
    code,
    error,
    data,
  }
}
