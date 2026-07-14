/**
 * ------------------------------------------------------------------
 * File Name   : apiFileRepository.js
 * Module      : Repository Layer
 * Description : 预留内网 API 文件仓储实现。
 * Responsibilities :
 *   - 保持文件仓储一致方法签名。
 *   - 当前不执行真实上传。
 *   - 避免保存虚假的下载地址。
 *
 * Dependencies :
 *   - repositoryError
 *
 * Future :
 *   - 未来可接入公司文件服务器或对象存储。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { REPOSITORY_ERROR_CODES, repositoryFailure } from '../../errors/repositoryError.js'

export const apiFileRepository = {
  listFiles() { return [] },
  getFileById() { return null },
  createFileAsset() { return notConfigured() },
  updateFileAsset() { return notConfigured() },
  deleteFileAsset() { return notConfigured() },
  listFileVersions() { return [] },
  createFileVersion() { return notConfigured() },
  deleteFileVersion() { return notConfigured() },
  initializeUpload() { return notConfigured() },
  confirmUpload() { return notConfigured() },
  cancelUpload() { return notConfigured() },
  getPreviewUrl() { return notConfigured() },
  requestDownload() { return notConfigured() },
  addFileToKnowledgePackage() { return notConfigured() },
  removeFileFromKnowledgePackage() { return notConfigured() },
  reorderPackageFiles() { return notConfigured() },
  extractMetadata() {
    return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'API repository is not configured')
  },
}
