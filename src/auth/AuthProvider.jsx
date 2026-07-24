/**
 * ------------------------------------------------------------------
 * File Name   : AuthProvider.jsx
 * Module      : 认证适配层
 * Description : 管理应用启动时的认证初始化流程。
 * Responsibilities :
 *   - API 模式调用 /auth/me 获取 CurrentUser。
 *   - localStorage 模式使用本地演示身份，避免阻塞演示页面。
 *   - 区分 unauthorized、forbidden 和网络错误状态。
 *
 * Dependencies :
 *   - React
 *   - authConfig
 *   - authService
 *   - developmentIdentityProvider
 *
 * Future :
 *   - 未来可接入百度 SSO 登录态初始化。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { authService } from '../services/authService.js'
import { authConfig } from './authConfig.js'
import { AUTH_STATUS, AuthContext } from './AuthContext.jsx'
import {
  getAuthenticatedAuthState,
  getExpiredAuthState,
  getInitialAuthState,
  mapAuthError,
} from './authStateUtils.js'
import { resetSessionExpiry, subscribeSessionExpiry } from './sessionExpiry.js'
import {
  resolveDevelopmentUsername,
  setDevelopmentUsername,
} from './developmentIdentityProvider.js'

export default function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(() => getInitialAuthState(authConfig))
  const { status, currentUser, error } = authState
  const [developmentUsername, setDevelopmentUsernameState] = useState(() =>
    resolveDevelopmentUsername(authConfig),
  )

  const refreshCurrentUser = useCallback(async () => {
    resetSessionExpiry()
    if (authConfig.configurationError) {
      setAuthState({
        status: AUTH_STATUS.ERROR,
        currentUser: null,
        error: authConfig.configurationError,
      })
      return null
    }

    if (!authConfig.apiMode) {
      const nextState = getInitialAuthState(authConfig)
      setAuthState(nextState)
      return nextState.currentUser
    }

    setAuthState({
      status: AUTH_STATUS.LOADING,
      currentUser: null,
      error: null,
    })

    try {
      const user = await authService.getCurrentUser()
      setAuthState(getAuthenticatedAuthState(user))
      resetSessionExpiry()
      return user
    } catch (requestError) {
      const nextState = mapAuthError(requestError)
      if (nextState.status !== AUTH_STATUS.UNAUTHORIZED) {
        setAuthState({
          ...nextState,
          currentUser: null,
        })
      }
      return null
    }
  }, [])

  useEffect(() => subscribeSessionExpiry(() => {
    setAuthState(getExpiredAuthState())
  }), [])

  const switchDevelopmentUser = useCallback(async (username) => {
    if (!authConfig.canShowDevelopmentSwitcher) return false
    const saved = setDevelopmentUsername(username)
    if (!saved) return false
    const nextUsername = resolveDevelopmentUsername(authConfig)
    setDevelopmentUsernameState(nextUsername)
    await refreshCurrentUser()
    return true
  }, [refreshCurrentUser])

  useEffect(() => {
    void refreshCurrentUser()
  }, [refreshCurrentUser])

  const value = useMemo(
    () => ({
      status,
      currentUser,
      error,
      developmentUsername,
      authRequired: authConfig.apiMode,
      refreshCurrentUser,
      switchDevelopmentUser,
    }),
    [status, currentUser, error, developmentUsername, refreshCurrentUser, switchDevelopmentUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
