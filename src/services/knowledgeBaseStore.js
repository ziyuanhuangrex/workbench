/**
 * ------------------------------------------------------------------
 * File Name   : knowledgeBaseStore.js
 * Module      : Service Layer
 * Description : 保留旧版知识包 Store 名称的兼容包装。
 * Responsibilities :
 *   - 将旧 Store 方法转发到 KnowledgePackage Service。
 *   - 保持历史 import 不失效。
 *   - 不再直接访问浏览器存储。
 *
 * Dependencies :
 *   - knowledgePackageService
 *   - storageKeys
 *   - repositoryEvents
 *
 * Future :
 *   - 页面和旧代码完全迁移后可移除此兼容文件。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { REPOSITORY_EVENTS } from '../repositories/repositoryEvents.js'
import { STORAGE_KEYS } from '../storage/storageKeys.js'
import { knowledgePackageService } from './knowledgePackageService.js'

export const KNOWLEDGE_PACKS_STORAGE_KEY = STORAGE_KEYS.KNOWLEDGE_PACKAGES
export const KNOWLEDGE_PACKS_UPDATED_EVENT = REPOSITORY_EVENTS.KNOWLEDGE_PACKAGES_UPDATED

export const knowledgeBaseStore = {
  getKnowledgePacks() {
    return knowledgePackageService.getKnowledgePackages({ status: null })
  },

  getKnowledgePackById(id) {
    return knowledgePackageService.getKnowledgePackageById(id)
  },

  createKnowledgePack(data) {
    return knowledgePackageService.createKnowledgePackage(data)
  },

  updateKnowledgePack(id, updates) {
    return knowledgePackageService.updateKnowledgePackage(id, updates)
  },

  deleteKnowledgePack(id) {
    return knowledgePackageService.deleteKnowledgePackage(id)
  },

  addFilesToKnowledgePack(packId, files) {
    return knowledgePackageService.addFilesToKnowledgePackage(packId, files)
  },

  updateKnowledgeFile(packId, fileId, updates) {
    return knowledgePackageService.updateKnowledgeFile(packId, fileId, updates)
  },

  deleteKnowledgeFile(packId, fileId) {
    return knowledgePackageService.deleteKnowledgeFile(packId, fileId)
  },

  resetKnowledgePacks() {
    return knowledgePackageService.resetKnowledgePackages()
  },

  subscribeKnowledgePacks(listener) {
    return knowledgePackageService.subscribeKnowledgePackages(listener)
  },
}
