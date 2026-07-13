/**
 * ------------------------------------------------------------------
 * File Name   : fileMapper.js
 * Module      : Mapper Layer
 * Description : 标准化知识包内文件元数据。
 * Responsibilities :
 *   - 兼容 title/name、format/type、fileName 等历史字段。
 *   - 补齐数组、字符串、日期和 storageStatus 默认值。
 *   - 确保不会把 File 对象或 blob URL 写入持久化数据。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可扩展真实文件服务器返回字段映射。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export function createId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function nowIso() {
  return new Date().toISOString()
}

export function normalizeTags(value) {
  if (Array.isArray(value)) return value.filter(Boolean)

  return String(value ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

function inferFormat(file) {
  const name = file?.name ?? file?.title ?? file?.fileName ?? ''
  const extension = String(name).includes('.') ? String(name).split('.').pop().toLowerCase() : ''
  return file?.format ?? file?.type ?? file?.fileFormat ?? extension ?? 'link'
}

export function normalizeFile(rawFile = {}, packageId = '') {
  const timestamp = nowIso()
  const name = rawFile.name ?? rawFile.title ?? rawFile.fileName ?? '未命名文件'
  const updatedAt = rawFile.updatedAt ?? rawFile.lastModified?.slice?.(0, 10) ?? timestamp.slice(0, 10)
  const url = rawFile.url ?? ''
  const storageStatus = rawFile.storageStatus ?? (url ? 'available' : 'metadata-only')
  const format = inferFormat(rawFile)

  return {
    ...rawFile,
    id: rawFile.id ?? createId('file'),
    knowledgePackageId: rawFile.knowledgePackageId ?? packageId,
    name,
    title: rawFile.title ?? name,
    type: rawFile.type ?? format,
    format,
    fileName: rawFile.fileName ?? name,
    fileFormat: rawFile.fileFormat ?? format,
    size: Number(rawFile.size ?? rawFile.fileSize) || rawFile.size || 0,
    fileSize: rawFile.fileSize ?? rawFile.size ?? 0,
    materialType: rawFile.materialType ?? rawFile.workflowTaskName ?? '',
    description: rawFile.description ?? '',
    tags: normalizeTags(rawFile.tags),
    fileSource: rawFile.fileSource ?? (url ? 'internal_link' : 'uploaded_file'),
    url,
    owner: rawFile.owner ?? '',
    lastModified: rawFile.lastModified ?? timestamp,
    createdAt: rawFile.createdAt ?? timestamp,
    updatedAt,
    status: rawFile.status ?? 'active',
    storageStatus,
  }
}

export function normalizeFiles(rawFiles, packageId = '') {
  return Array.isArray(rawFiles) ? rawFiles.map((file) => normalizeFile(file, packageId)) : []
}
