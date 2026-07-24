/**
 * ------------------------------------------------------------------
 * File Name   : authStateUtils.js
 * Module      : 认证适配层
 * Description : 提供认证状态转换的纯函数。
 * Responsibilities :
 *   - 根据配置决定初始认证状态。
 *   - 根据 API 错误类型映射认证状态。
 *   - 让 AuthProvider 逻辑可单元测试。
 *
 * Dependencies :
 *   - apiErrors
 *   - AuthContext
 *
 * Future :
 *   - 未来可扩展 SSO 回调和会话过期状态。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { ApiForbiddenError, ApiUnauthorizedError } from '../api/apiErrors.js'
import { AUTH_STATUS } from './authStatus.js'

export function getInitialAuthState(config) {
  if (config.configurationError) {
    return {
      status: AUTH_STATUS.ERROR,
      currentUser: null,
      error: config.configurationError,
    }
  }

  if (!config.apiMode) {
    return {
      status: AUTH_STATUS.AUTHENTICATED,
      currentUser: {
        id: 'local-demo-user',
        externalId: null,
        username: 'local-demo-user',
        displayName: '本地演示用户',
        departmentId: null,
        userType: 'LOCAL_DEMO',
        status: 'ACTIVE',
        isSystem: false,
        permissionCodes: [],
        authenticationSource: 'LOCAL',
      },
      error: null,
    }
  }

  return {
    status: AUTH_STATUS.IDLE,
    currentUser: null,
    error: null,
  }
}

export function mapAuthError(error) {
  if (error instanceof ApiUnauthorizedError) {
    return {
      status: AUTH_STATUS.UNAUTHORIZED,
      error: '登录状态已失效，请重新登录。',
    }
  }

  if (error instanceof ApiForbiddenError) {
    return {
      status: AUTH_STATUS.FORBIDDEN,
      error: '当前开发账号已被禁用或锁定。',
    }
  }

  return {
    status: AUTH_STATUS.ERROR,
    error: '暂时无法连接后端服务，请检查服务是否启动。',
  }
}

export function getExpiredAuthState() {
  return {
    status: AUTH_STATUS.UNAUTHORIZED,
    currentUser: null,
    error: '登录状态已失效，请重新登录。',
  }
}

export function getAuthenticatedAuthState(currentUser) {
  return {
    status: AUTH_STATUS.AUTHENTICATED,
    currentUser,
    error: null,
  }
}
