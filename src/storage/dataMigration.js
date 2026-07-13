/**
 * ------------------------------------------------------------------
 * File Name   : dataMigration.js
 * Module      : Storage Layer
 * Description : 预留本地存储数据迁移入口。
 * Responsibilities :
 *   - 记录当前版本 storage key 的兼容策略。
 *   - 为未来字段或 key 升级提供集中迁移位置。
 *   - 避免 Repository 内散落迁移逻辑。
 *
 * Dependencies :
 *   - storageKeys
 *
 * Future :
 *   - 未来可增加多版本 migration pipeline。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { STORAGE_KEYS } from './storageKeys.js'

export const STORAGE_MIGRATIONS = {
  currentKnowledgePackageKey: STORAGE_KEYS.KNOWLEDGE_PACKAGES,
  currentProductKey: STORAGE_KEYS.PRODUCTS,
  currentRecentUsageKey: STORAGE_KEYS.RECENT_USAGE,
  legacyRecentUsageKey: 'knowledge-workbench-recent-usage',
}
