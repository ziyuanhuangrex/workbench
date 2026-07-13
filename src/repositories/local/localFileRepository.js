/**
 * ------------------------------------------------------------------
 * File Name   : localFileRepository.js
 * Module      : Repository Layer
 * Description : 提供本地文件元数据提取能力，不持久化文件内容。
 * Responsibilities :
 *   - 从浏览器 File 对象读取名称、格式、大小和修改时间。
 *   - 标记 storageStatus 为 metadata-only。
 *   - 避免写入 File 对象或 blob URL。
 *
 * Dependencies :
 *   - fileMapper
 *
 * Future :
 *   - 未来可替换为真实文件上传 Repository。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { createId } from '../../mappers/fileMapper.js'

function formatFileSize(size) {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${size} B`
}

function slugify(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const localFileRepository = {
  extractMetadata(file) {
    const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : ''
    const lastModifiedDate = file.lastModified
      ? new Date(file.lastModified).toISOString()
      : new Date().toISOString()

    return {
      success: true,
      data: {
        id: `local-file-${Date.now()}-${slugify(file.name) || createId('file')}`,
        name: file.name,
        fileName: file.name,
        size: file.size,
        fileSize: formatFileSize(file.size),
        format: extension || 'file',
        fileFormat: extension,
        lastModified: lastModifiedDate,
        updatedAt: lastModifiedDate.slice(0, 10),
        description: '',
        fileSource: 'uploaded_file',
        url: '',
        storageStatus: 'metadata-only',
        status: 'active',
      },
    }
  },
}
