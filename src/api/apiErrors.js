/**
 * ------------------------------------------------------------------
 * File Name   : apiErrors.js
 * Module      : API Layer
 * Description : 定义前端 API 请求的统一错误类型。
 * Responsibilities :
 *   - 区分 401、403、业务错误和网络错误。
 *   - 保留后端 requestId 便于排查。
 *   - 避免向页面暴露 Header、Token 或内部异常详情。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可接入统一 Toast 和监控上报。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export class ApiRequestError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = options.status ?? 0
    this.code = options.code ?? 'API_REQUEST_ERROR'
    this.requestId = options.requestId ?? ''
    this.details = options.details
  }
}

export class ApiUnauthorizedError extends ApiRequestError {
  constructor(message = '身份验证失败，请检查开发认证配置。', options = {}) {
    super(message, {
      ...options,
      status: 401,
      code: options.code ?? 'UNAUTHORIZED',
    })
    this.name = 'ApiUnauthorizedError'
  }
}

export class ApiForbiddenError extends ApiRequestError {
  constructor(message = '当前账号没有执行此操作的权限。', options = {}) {
    super(message, {
      ...options,
      status: 403,
      code: options.code ?? 'FORBIDDEN',
    })
    this.name = 'ApiForbiddenError'
  }
}

export class ApiNetworkError extends ApiRequestError {
  constructor(message = '暂时无法连接后端服务，请检查服务是否启动。', options = {}) {
    super(message, {
      ...options,
      status: 0,
      code: options.code ?? 'NETWORK_ERROR',
    })
    this.name = 'ApiNetworkError'
  }
}
