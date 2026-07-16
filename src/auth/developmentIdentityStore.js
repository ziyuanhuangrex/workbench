/**
 * ------------------------------------------------------------------
 * File Name   : developmentIdentityStore.js
 * Module      : 认证适配层
 * Description : 管理开发身份在浏览器本地的安全读写。
 * Responsibilities :
 *   - 统一维护开发身份 localStorage key。
 *   - 只保存白名单中的虚拟开发用户。
 *   - 为开发身份切换器提供持久化能力。
 *
 * Dependencies :
 *   - localStorageClient
 *
 * Future :
 *   - 真实 SSO 接入后可删除该开发态存储。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { localStorageClient } from '../storage/localStorageClient.js'

export const DEVELOPMENT_IDENTITY_STORAGE_KEY = 'workbench.devAuth.username'

export const developmentIdentityStore = {
  get() {
    return localStorageClient.getJson(DEVELOPMENT_IDENTITY_STORAGE_KEY, '')
  },

  set(username) {
    return localStorageClient.setJson(DEVELOPMENT_IDENTITY_STORAGE_KEY, username)
  },

  clear() {
    return localStorageClient.remove(DEVELOPMENT_IDENTITY_STORAGE_KEY)
  },
}
