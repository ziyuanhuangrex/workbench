/**
 * ------------------------------------------------------------------
 * File Name   : storageKeys.js
 * Module      : Storage Layer
 * Description : 统一维护浏览器本地存储 key，避免多处硬编码。
 * Responsibilities :
 *   - 暴露知识包、产品和最近使用记录的 storage key。
 *   - 保留历史 key，避免重构造成用户数据丢失。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可增加版本化 key 和跨版本迁移映射。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export const STORAGE_KEYS = {
  KNOWLEDGE_PACKAGES: 'workbench_knowledge_packs_v1',
  PRODUCTS: 'workbench_products_v1',
  RECENT_USAGE: 'workbench_recent_usage_v1',
  FAVORITES: 'workbench_favorites_v1',
}
