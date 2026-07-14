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

export const FILE_UPLOAD_STATUSES = [
  'pending',
  'initializing',
  'uploading',
  'uploaded',
  'processing',
  'ready',
  'failed',
  'cancelled',
]

export const FILE_PREVIEW_STATUSES = [
  'unavailable',
  'pending',
  'processing',
  'ready',
  'failed',
]

export const VIRUS_SCAN_STATUSES = [
  'pending',
  'scanning',
  'clean',
  'infected',
  'failed',
  'skipped',
]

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

function inferExtension(file) {
  const name = file?.originalFilename ?? file?.fileName ?? file?.name ?? file?.title ?? ''
  const extension = String(name).includes('.') ? String(name).split('.').pop().toLowerCase() : ''
  return file?.extension ?? file?.fileFormat ?? file?.format ?? extension
}

function normalizeVersion(rawFile, timestamp, fileVersionId, versionNo) {
  return {
    fileVersionId,
    versionNo,
    fileName: rawFile.fileName ?? rawFile.name ?? rawFile.title ?? '未命名文件',
    originalFilename: rawFile.originalFilename ?? rawFile.fileName ?? rawFile.name ?? rawFile.title ?? '未命名文件',
    fileSize: rawFile.fileSize ?? rawFile.size ?? 0,
    fileHash: rawFile.fileHash ?? '',
    mimeType: rawFile.mimeType ?? '',
    extension: inferExtension(rawFile),
    uploadStatus: rawFile.uploadStatus ?? 'ready',
    previewStatus: rawFile.previewStatus ?? (rawFile.previewUrl ? 'ready' : 'unavailable'),
    virusScanStatus: rawFile.virusScanStatus ?? 'skipped',
    storageProvider: rawFile.storageProvider ?? 'metadata-only',
    objectKey: rawFile.objectKey ?? '',
    previewUrl: rawFile.previewUrl ?? '',
    downloadUrl: rawFile.downloadUrl ?? rawFile.url ?? '',
    createdAt: rawFile.createdAt ?? timestamp,
    updatedAt: rawFile.updatedAt ?? timestamp.slice(0, 10),
    uploadedBy: rawFile.uploadedBy ?? rawFile.owner ?? '',
  }
}

export function normalizeFile(rawFile = {}, packageId = '') {
  const timestamp = nowIso()
  const name = rawFile.name ?? rawFile.title ?? rawFile.fileName ?? '未命名文件'
  const updatedAt = rawFile.updatedAt ?? rawFile.lastModified?.slice?.(0, 10) ?? timestamp.slice(0, 10)
  const url = rawFile.url ?? rawFile.downloadUrl ?? ''
  const storageStatus = rawFile.storageStatus ?? (url ? 'available' : 'metadata-only')
  const format = inferFormat(rawFile)
  const extension = inferExtension({ ...rawFile, format })
  const fileAssetId = rawFile.fileAssetId ?? rawFile.assetId ?? createId('file-asset')
  const fileVersionId = rawFile.fileVersionId ?? rawFile.versionId ?? createId('file-version')
  const versionNo = Number(rawFile.versionNo) || 1
  const displayName = rawFile.displayName ?? rawFile.title ?? name
  const versionSnapshot = normalizeVersion(rawFile, timestamp, fileVersionId, versionNo)
  const versions = Array.isArray(rawFile.versions) && rawFile.versions.length > 0
    ? rawFile.versions
    : [versionSnapshot]

  return {
    ...rawFile,
    id: rawFile.id ?? createId('file'),
    knowledgePackageId: rawFile.knowledgePackageId ?? packageId,
    fileAssetId,
    fileVersionId,
    name,
    title: rawFile.title ?? name,
    displayName,
    originalFilename: rawFile.originalFilename ?? rawFile.fileName ?? name,
    type: rawFile.type ?? format,
    format,
    extension,
    fileName: rawFile.fileName ?? name,
    fileFormat: rawFile.fileFormat ?? format,
    size: Number(rawFile.size ?? rawFile.fileSize) || rawFile.size || 0,
    fileSize: rawFile.fileSize ?? rawFile.size ?? 0,
    fileHash: rawFile.fileHash ?? '',
    materialType: rawFile.materialType ?? rawFile.workflowTaskName ?? '',
    materialTypeId: rawFile.materialTypeId ?? rawFile.workflowTaskId ?? '',
    mimeType: rawFile.mimeType ?? '',
    description: rawFile.description ?? '',
    tags: normalizeTags(rawFile.tags),
    fileSource: rawFile.fileSource ?? (url ? 'internal_link' : 'uploaded_file'),
    url,
    owner: rawFile.owner ?? '',
    uploadedBy: rawFile.uploadedBy ?? rawFile.owner ?? '',
    lastModified: rawFile.lastModified ?? timestamp,
    createdAt: rawFile.createdAt ?? timestamp,
    updatedAt,
    status: rawFile.status ?? 'active',
    versionNo,
    uploadStatus: rawFile.uploadStatus ?? (url ? 'ready' : 'pending'),
    previewStatus: rawFile.previewStatus ?? (rawFile.previewUrl ? 'ready' : 'unavailable'),
    virusScanStatus: rawFile.virusScanStatus ?? 'skipped',
    downloadPermission: rawFile.downloadPermission ?? rawFile.permissionLevel ?? 'department',
    permissionLevel: rawFile.permissionLevel ?? rawFile.downloadPermission ?? 'department',
    storageProvider: rawFile.storageProvider ?? (url ? 'internal-link' : 'metadata-only'),
    objectKey: rawFile.objectKey ?? '',
    previewUrl: rawFile.previewUrl ?? '',
    downloadUrl: rawFile.downloadUrl ?? url,
    storageStatus,
    versions,
  }
}

export function normalizeFiles(rawFiles, packageId = '') {
  return Array.isArray(rawFiles) ? rawFiles.map((file) => normalizeFile(file, packageId)) : []
}
