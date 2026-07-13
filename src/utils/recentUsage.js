/**
 * ------------------------------------------------------------------
 * File Name   : recentUsage.js
 * Module      : Utility Layer
 * Description : 持久化和更新本地最近使用记录。
 * Responsibilities :
 *   - 通过统一 storage client 读取最近使用记录。
 *   - 兼容旧版最近使用 storage key。
 *   - 新增或前置重复使用项，并限制最大数量。
 *
 * Dependencies :
 *   - localStorageClient
 *   - storageKeys
 *
 * Future :
 *   - 后续可与用户账号系统同步，实现跨设备历史记录。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { localStorageClient } from '../storage/localStorageClient.js'
import { STORAGE_KEYS } from '../storage/storageKeys.js'

const LEGACY_RECENT_USAGE_KEY = 'knowledge-workbench-recent-usage'
const MAX_RECENT_USAGE = 5

function readRecentUsage() {
  const currentValue = localStorageClient.getJson(STORAGE_KEYS.RECENT_USAGE, null)
  if (Array.isArray(currentValue)) return currentValue

  const legacyValue = localStorageClient.getJson(LEGACY_RECENT_USAGE_KEY, [])
  if (Array.isArray(legacyValue) && legacyValue.length > 0) {
    localStorageClient.setJson(STORAGE_KEYS.RECENT_USAGE, legacyValue)
  }
  return Array.isArray(legacyValue) ? legacyValue : []
}

export function getRecentUsage() {
  return readRecentUsage().slice(0, MAX_RECENT_USAGE)
}

export function addRecentUsage(item) {
  const usedAt = new Date().toISOString()
  const nextItem = {
    ...item,
    usedAt,
  }
  const currentItems = getRecentUsage()
  const nextItems = [
    nextItem,
    ...currentItems.filter((entry) => entry.id !== nextItem.id),
  ].slice(0, MAX_RECENT_USAGE)

  localStorageClient.setJson(STORAGE_KEYS.RECENT_USAGE, nextItems)
  return nextItems
}

export function clearRecentUsage() {
  localStorageClient.remove(STORAGE_KEYS.RECENT_USAGE)
  return []
}
