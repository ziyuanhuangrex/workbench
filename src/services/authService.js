/**
 * ------------------------------------------------------------------
 * File Name   : authService.js
 * Module      : Service Layer
 * Description : 获取并标准化当前认证用户。
 * Responsibilities :
 *   - 通过统一 API Client 调用 /auth/me。
 *   - 返回稳定 CurrentUser 前端结构。
 *   - 避免暴露 roles、permissions、Token 或敏感字段。
 *
 * Dependencies :
 *   - apiClient
 *
 * Future :
 *   - 未来可替换为百度 SSO 当前用户查询服务。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { apiClient } from './apiClient.js'

/**
 * @typedef {Object} CurrentUser
 * @property {string} id
 * @property {string|null} externalId
 * @property {string} username
 * @property {string} displayName
 * @property {string|null} departmentId
 * @property {string} userType
 * @property {string} status
 * @property {boolean} isSystem
 * @property {string[]} permissionCodes
 * @property {string} authenticationSource
 */

export const authService = {
  async getCurrentUser() {
    const user = await apiClient.get('/auth/me')
    return normalizeCurrentUser(user)
  },
}

export function normalizeCurrentUser(user) {
  if (!user || typeof user !== 'object') {
    throw new Error('Invalid current user response')
  }

  const normalized = {
    id: String(user.id ?? ''),
    externalId: user.externalId ?? null,
    username: String(user.username ?? ''),
    displayName: String(user.displayName ?? ''),
    departmentId: user.departmentId ?? null,
    userType: String(user.userType ?? ''),
    status: String(user.status ?? ''),
    isSystem: user.isSystem === true,
    permissionCodes: normalizePermissionCodes(user.permissionCodes),
    authenticationSource: String(user.authenticationSource ?? ''),
  }

  if (!normalized.id || !normalized.username || !normalized.status) {
    throw new Error('Invalid current user response')
  }

  return normalized
}

function normalizePermissionCodes(value) {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((code) => typeof code === 'string').map((code) => code.trim()).filter(Boolean))]
}
