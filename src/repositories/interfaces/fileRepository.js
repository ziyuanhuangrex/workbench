/**
 * ------------------------------------------------------------------
 * File Name   : fileRepository.js
 * Module      : Repository Interface
 * Description : 定义文件元数据仓储接口约定。
 * Responsibilities :
 *   - 约定文件资产、文件版本和上传流程方法。
 *   - 预留直传对象存储所需的初始化和确认接口。
 *   - 说明当前演示模式只登记文件元数据。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可扩展真实上传、下载和权限校验接口。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export class FileRepository {
  listFiles() { throw new Error('Not implemented') }
  getFileById() { throw new Error('Not implemented') }
  createFileAsset() { throw new Error('Not implemented') }
  updateFileAsset() { throw new Error('Not implemented') }
  deleteFileAsset() { throw new Error('Not implemented') }
  listFileVersions() { throw new Error('Not implemented') }
  createFileVersion() { throw new Error('Not implemented') }
  deleteFileVersion() { throw new Error('Not implemented') }
  initializeUpload() { throw new Error('Not implemented') }
  confirmUpload() { throw new Error('Not implemented') }
  cancelUpload() { throw new Error('Not implemented') }
  getPreviewUrl() { throw new Error('Not implemented') }
  requestDownload() { throw new Error('Not implemented') }
  previewFileAsset() { throw new Error('Not implemented') }
  downloadFileAsset() { throw new Error('Not implemented') }
  addFileToKnowledgePackage() { throw new Error('Not implemented') }
  removeFileFromKnowledgePackage() { throw new Error('Not implemented') }
  reorderPackageFiles() { throw new Error('Not implemented') }
  extractMetadata() { throw new Error('Not implemented') }
}
