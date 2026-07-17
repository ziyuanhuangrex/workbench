/**
 * ------------------------------------------------------------------
 * File Name   : fileService.js
 * Module      : Service Layer
 * Description : 提供文件元数据查询和提取能力。
 * Responsibilities :
 *   - 读取默认文件元数据。
 *   - 从浏览器 File 对象提取本地元数据。
 *   - 明确当前上传仅登记 metadata-only。
 *
 * Dependencies :
 *   - documents
 *   - repositoryFactory
 *
 * Future :
 *   - 未来可接入真实文件上传和下载服务。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { documents } from '../data/documents.js'
import { getFileRepository } from '../repositories/repositoryFactory.js'
import { filterDocuments } from '../utils/filterDocuments.js'

const fileRepository = getFileRepository()

export const fileService = {
  getDocuments(filters = {}, dictionaries = {}) {
    return filterDocuments(documents, filters, dictionaries)
  },

  listFiles(files = [], query = {}) {
    if (!Array.isArray(files) && typeof files === 'object') {
      return fileRepository.listFiles(files)
    }

    return fileRepository.listFiles(files, query)
  },

  getFileById(files = [], fileId) {
    return fileRepository.getFileById(files, fileId)
  },

  createFileAsset(payload) {
    return fileRepository.createFileAsset(payload)
  },

  updateFileAsset(file, updates) {
    return fileRepository.updateFileAsset(file, updates)
  },

  deleteFileAsset(fileAssetId) {
    return fileRepository.deleteFileAsset(fileAssetId)
  },

  listFileVersions(file) {
    return fileRepository.listFileVersions(file)
  },

  createFileVersion(file, updates) {
    return fileRepository.createFileVersion(file, updates)
  },

  deleteFileVersion(fileVersionId) {
    return fileRepository.deleteFileVersion(fileVersionId)
  },

  initializeUpload(payload) {
    if (typeof fileRepository.initiateFileUpload === 'function') {
      return fileRepository.initiateFileUpload(payload)
    }

    return fileRepository.initializeUpload(payload)
  },

  uploadFileContent(sessionId, file, onProgress) {
    if (typeof fileRepository.uploadFileContent !== 'function') {
      return {
        success: false,
        error: 'localStorage 模式不支持真实文件上传，请切换 API 模式。',
        data: null,
      }
    }

    return fileRepository.uploadFileContent(sessionId, file, onProgress)
  },

  completeFileUpload(sessionId) {
    if (typeof fileRepository.completeFileUpload === 'function') {
      return fileRepository.completeFileUpload(sessionId)
    }

    return fileRepository.confirmUpload({ uploadSessionId: sessionId })
  },

  confirmUpload(payload) {
    return fileRepository.confirmUpload(payload)
  },

  cancelUpload(payload) {
    return fileRepository.cancelUpload(payload)
  },

  getPreviewUrl(file) {
    return fileRepository.getPreviewUrl(file)
  },

  requestDownload(file) {
    return fileRepository.requestDownload(file)
  },

  extractFileMetadata(file) {
    return fileRepository.extractMetadata(file)
  },
}
