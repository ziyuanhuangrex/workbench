/**
 * ------------------------------------------------------------------
 * File Name   : knowledgePackageRepository.js
 * Module      : Repository Interface
 * Description : 定义知识包仓储接口约定。
 * Responsibilities :
 *   - 约定知识包和包内文件的数据访问方法。
 *   - 为 LocalStorage 与未来 API Repository 保持一致调用形态。
 *   - 说明未来方法可能切换为 Promise。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可用 TypeScript interface 替换 JSDoc 抽象类。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export class KnowledgePackageRepository {
  getAll() { throw new Error('Not implemented') }
  getById() { throw new Error('Not implemented') }
  create() { throw new Error('Not implemented') }
  update() { throw new Error('Not implemented') }
  delete() { throw new Error('Not implemented') }
  addFiles() { throw new Error('Not implemented') }
  updateFile() { throw new Error('Not implemented') }
  addFileToKnowledgePackage() { throw new Error('Not implemented') }
  removeFileFromKnowledgePackage() { throw new Error('Not implemented') }
  reorderPackageFiles() { throw new Error('Not implemented') }
  deleteFile() { throw new Error('Not implemented') }
  reset() { throw new Error('Not implemented') }
  subscribe() { throw new Error('Not implemented') }
}
