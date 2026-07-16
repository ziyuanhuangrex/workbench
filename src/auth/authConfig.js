/**
 * ------------------------------------------------------------------
 * File Name   : authConfig.js
 * Module      : 认证适配层
 * Description : 集中派生前端开发认证配置。
 * Responsibilities :
 *   - 基于 appConfig 标准化认证 Provider。
 *   - 判断是否允许开发身份和 x-dev-user Header。
 *   - 为 API Client 与 AuthProvider 提供稳定认证配置。
 *
 * Dependencies :
 *   - appConfig
 *
 * Future :
 *   - 未来可替换为百度 SSO 前端适配配置。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { appConfig } from '../config/appConfig.js'

export const SUPPORTED_AUTH_PROVIDERS = ['development']

export function createAuthConfig(config = appConfig) {
  const provider = String(config.authProvider ?? 'development').trim() || 'development'
  const production = config.isProduction === true || config.env === 'production'
  const dataSource = String(config.dataSource ?? 'local').trim() || 'local'
  const developmentUsername = String(config.devUsername ?? '').trim()
  const supportedProvider = SUPPORTED_AUTH_PROVIDERS.includes(provider)
  const developmentIdentityEnabled = provider === 'development' && !production
  const configurationError = !supportedProvider
    ? '当前前端认证 Provider 暂不支持。'
    : production && provider === 'development'
      ? '生产环境禁止使用开发身份认证。'
      : ''

  return {
    provider,
    developmentUsername,
    developmentIdentityEnabled,
    production,
    dataSource,
    apiMode: dataSource === 'api',
    canSendDevelopmentHeader: developmentIdentityEnabled && dataSource === 'api',
    canShowDevelopmentSwitcher: developmentIdentityEnabled,
    configurationError,
  }
}

export const authConfig = createAuthConfig()
