/**
 * ------------------------------------------------------------------
 * File Name   : fileService.js
 * Module      : Service Layer
 * Description : 提供文件元数据、真实上传、下载预览和版本管理能力。
 * Responsibilities :
 *   - 读取默认文件元数据。
 *   - 从浏览器 File 对象提取本地元数据。
 *   - 在 API 模式下委托真实 FileAsset/FileVersion/UploadSession 接口。
 *   - 在 localStorage 模式下明确拒绝真实上传和历史版本访问，避免伪装成功。
 *
 * Dependencies :
 *   - documents
 *   - repositoryFactory
 *
 * Constraints :
 *   - localStorage 模式只维护元数据/外部链接，不创建虚假的服务器文件内容。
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

  deleteFileAsset(fileAsset, version) {
    return fileRepository.deleteFileAsset(fileAsset, version)
  },

  listFileVersions(file, query) {
    return fileRepository.listFileVersions(file, query)
  },

  createFileVersion(file, updates) {
    return fileRepository.createFileVersion(file, updates)
  },

  setCurrentFileVersion(fileVersionId, version) {
    if (typeof fileRepository.setCurrentFileVersion === 'function') {
      return fileRepository.setCurrentFileVersion(fileVersionId, version)
    }

    return {
      success: false,
      error: '当前数据源不支持设置当前文件版本。',
      data: null,
    }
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

  previewFileAsset(file) {
    if (typeof fileRepository.previewFileAsset === 'function') {
      return fileRepository.previewFileAsset(file)
    }

    return fileRepository.getPreviewUrl(file)
  },

  downloadFileAsset(file) {
    if (typeof fileRepository.downloadFileAsset === 'function') {
      return fileRepository.downloadFileAsset(file)
    }

    return fileRepository.requestDownload(file)
  },

  previewFileVersion(file, version) {
    if (typeof fileRepository.previewFileVersion === 'function') {
      return fileRepository.previewFileVersion(file, version)
    }

    void file
    void version
    return {
      success: false,
      error: '当前数据源不支持历史版本预览，请切换 API 模式。',
      data: null,
    }
  },

  downloadFileVersion(file, version) {
    if (typeof fileRepository.downloadFileVersion === 'function') {
      return fileRepository.downloadFileVersion(file, version)
    }

    void file
    void version
    return {
      success: false,
      error: '当前数据源不支持历史版本下载，请切换 API 模式。',
      data: null,
    }
  },

  extractFileMetadata(file) {
    return fileRepository.extractMetadata(file)
  },
}
