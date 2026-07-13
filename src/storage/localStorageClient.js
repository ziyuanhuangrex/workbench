/**
 * ------------------------------------------------------------------
 * File Name   : localStorageClient.js
 * Module      : Storage Layer
 * Description : 安全封装浏览器 localStorage JSON 读写。
 * Responsibilities :
 *   - 提供 getJson、setJson、remove、has 等统一方法。
 *   - 捕获 storage 不可用、JSON 解析失败等异常。
 *   - 避免 Repository 直接散落访问 localStorage。
 *
 * Dependencies :
 *   - Browser localStorage
 *
 * Future :
 *   - 未来可替换为 IndexedDB 或加密存储适配器。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

function getStorage() {
  if (typeof window === 'undefined') return null

  try {
    return window.localStorage
  } catch {
    return null
  }
}

export const localStorageClient = {
  getJson(key, fallback) {
    const storage = getStorage()
    if (!storage) return fallback

    try {
      const rawValue = storage.getItem(key)
      if (rawValue === null) return fallback
      return JSON.parse(rawValue)
    } catch (error) {
      console.warn(`Failed to parse localStorage key: ${key}`, error)
      return fallback
    }
  },

  setJson(key, value) {
    const storage = getStorage()
    if (!storage) return false

    try {
      storage.setItem(key, JSON.stringify(value))
      return true
    } catch (error) {
      console.warn(`Failed to write localStorage key: ${key}`, error)
      return false
    }
  },

  remove(key) {
    const storage = getStorage()
    if (!storage) return false

    try {
      storage.removeItem(key)
      return true
    } catch (error) {
      console.warn(`Failed to remove localStorage key: ${key}`, error)
      return false
    }
  },

  has(key) {
    const storage = getStorage()
    if (!storage) return false

    try {
      return storage.getItem(key) !== null
    } catch {
      return false
    }
  },
}
