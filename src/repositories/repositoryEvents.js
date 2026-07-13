/**
 * ------------------------------------------------------------------
 * File Name   : repositoryEvents.js
 * Module      : Repository Layer
 * Description : 提供仓储层同标签页更新事件。
 * Responsibilities :
 *   - 统一派发知识包更新事件。
 *   - 统一订阅和移除事件监听。
 *   - 配合 storage 事件实现多标签页同步。
 *
 * Dependencies :
 *   - Browser CustomEvent
 *
 * Future :
 *   - 未来可替换为轻量事件总线或 BroadcastChannel。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export const REPOSITORY_EVENTS = {
  KNOWLEDGE_PACKAGES_UPDATED: 'knowledge-packs-updated',
}

export function notifyKnowledgePackagesUpdated() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(REPOSITORY_EVENTS.KNOWLEDGE_PACKAGES_UPDATED))
}

export function subscribeKnowledgePackagesUpdated(listener) {
  if (typeof window === 'undefined') return () => {}

  window.addEventListener(REPOSITORY_EVENTS.KNOWLEDGE_PACKAGES_UPDATED, listener)
  return () => window.removeEventListener(REPOSITORY_EVENTS.KNOWLEDGE_PACKAGES_UPDATED, listener)
}
