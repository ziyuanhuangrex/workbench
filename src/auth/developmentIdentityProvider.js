/**
 * ------------------------------------------------------------------
 * File Name   : developmentIdentityProvider.js
 * Module      : 认证适配层
 * Description : 为开发环境生成受控的 x-dev-user 请求头。
 * Responsibilities :
 *   - 按 URL 参数、localStorage、环境变量优先级解析开发用户。
 *   - 使用白名单校验开发用户名。
 *   - 仅在认证配置明确允许时生成开发身份 Header。
 *
 * Dependencies :
 *   - authConfig
 *   - developmentIdentityStore
 *
 * Future :
 *   - 未来可由百度 SSO Identity Provider 替代。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { authConfig } from './authConfig.js'
import { developmentIdentityStore } from './developmentIdentityStore.js'

export const DEVELOPMENT_USERNAMES = [
  'dev-system-admin',
  'dev-knowledge-admin',
  'dev-knowledge-user',
  'dev-no-permission',
  'dev-disabled-user',
  'dev-locked-user',
]

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isAllowedDevelopmentUsername(value) {
  const username = normalizeUsername(value)
  return username !== '' && !UUID_PATTERN.test(username) && DEVELOPMENT_USERNAMES.includes(username)
}

export function normalizeUsername(value) {
  return String(value ?? '').trim().toLowerCase()
}

export function getUrlDevelopmentUsername(search = getWindowSearch()) {
  const params = new URLSearchParams(search)
  const username = normalizeUsername(params.get('devUser'))
  return isAllowedDevelopmentUsername(username) ? username : ''
}

export function resolveDevelopmentUsername(config = authConfig, store = developmentIdentityStore, search) {
  if (!config.developmentIdentityEnabled) return ''

  const urlUsername = getUrlDevelopmentUsername(search)
  if (urlUsername) {
    store.set(urlUsername)
    return urlUsername
  }

  const storedUsername = normalizeUsername(store.get())
  if (storedUsername) {
    if (isAllowedDevelopmentUsername(storedUsername)) {
      return storedUsername
    }
    store.clear()
  }

  const configuredUsername = normalizeUsername(config.developmentUsername)
  return isAllowedDevelopmentUsername(configuredUsername) ? configuredUsername : ''
}

export function setDevelopmentUsername(username, store = developmentIdentityStore) {
  const normalized = normalizeUsername(username)
  if (!isAllowedDevelopmentUsername(normalized)) {
    return false
  }
  return store.set(normalized)
}

export function getDevelopmentAuthHeaders(config = authConfig, store = developmentIdentityStore) {
  if (!config.canSendDevelopmentHeader) return {}

  const username = resolveDevelopmentUsername(config, store)
  if (!username) return {}

  return {
    'x-dev-user': username,
  }
}

function getWindowSearch() {
  if (typeof window === 'undefined') return ''
  return window.location?.search ?? ''
}
