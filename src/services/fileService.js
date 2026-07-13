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

  extractFileMetadata(file) {
    return fileRepository.extractMetadata(file)
  },
}
