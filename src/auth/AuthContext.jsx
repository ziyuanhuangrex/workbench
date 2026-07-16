/**
 * ------------------------------------------------------------------
 * File Name   : AuthContext.jsx
 * Module      : 认证适配层
 * Description : 提供前端认证状态 Context。
 * Responsibilities :
 *   - 暴露当前用户、认证状态和错误信息。
 *   - 暴露刷新当前用户和切换开发用户方法。
 *   - 避免页面组件直接读取开发认证 Header。
 *
 * Dependencies :
 *   - React
 *
 * Future :
 *   - 未来可扩展为真实 SSO 认证状态容器。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { createContext, useContext } from 'react'
import { AUTH_STATUS } from './authStatus.js'

export { AUTH_STATUS }

export const AuthContext = createContext({
  status: AUTH_STATUS.IDLE,
  currentUser: null,
  error: null,
  developmentUsername: '',
  authRequired: false,
  refreshCurrentUser: async () => null,
  switchDevelopmentUser: async () => false,
})

export function useAuth() {
  return useContext(AuthContext)
}
