/**
 * ------------------------------------------------------------------
 * File Name   : apiKnowledgePackageRepository.js
 * Module      : Repository Layer
 * Description : 预留内网 API 知识包仓储实现。
 * Responsibilities :
 *   - 提供与本地知识包仓储一致的方法签名。
 *   - 在未配置 API 时明确返回未启用错误。
 *   - 不影响当前 local 数据源路径。
 *
 * Dependencies :
 *   - repositoryError
 *
 * Future :
 *   - 未来可基于 appConfig.apiBaseUrl 接入公司内网 API。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { REPOSITORY_ERROR_CODES, repositoryFailure } from '../../errors/repositoryError.js'

function notConfigured() {
  return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'API repository is not configured')
}

export const apiKnowledgePackageRepository = {
  getAll() { return [] },
  getById() { return null },
  create() { return notConfigured() },
  update() { return notConfigured() },
  delete() { return notConfigured() },
  addFiles() { return notConfigured() },
  updateFile() { return notConfigured() },
  addFileToKnowledgePackage() { return notConfigured() },
  removeFileFromKnowledgePackage() { return notConfigured() },
  reorderPackageFiles() { return notConfigured() },
  deleteFile() { return notConfigured() },
  reset() { return [] },
  subscribe() { return () => {} },
}
