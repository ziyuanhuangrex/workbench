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

import { REPOSITORY_ERROR_CODES, repositoryFailure, repositorySuccess } from '../../errors/repositoryError.js'
import { apiClient } from '../../services/apiClient.js'

export const apiFileRepository = {
  listFiles(query) { return listFileAssets(query) },
  getFileById() { return null },
  createFileAsset(payload) { return createFileAsset(payload) },
  updateFileAsset() { return notConfigured() },
  deleteFileAsset(file, version) { return deleteFileAsset(file, version) },
  listFileVersions(file, query) { return listFileVersions(file, query) },
  createFileVersion() { return notConfigured() },
  setCurrentFileVersion(fileVersionId, version) { return setCurrentFileVersion(fileVersionId, version) },
  deleteFileVersion() { return notConfigured() },
  initiateFileUpload(payload) { return initiateFileUpload(payload) },
  uploadFileContent(sessionId, file) { return uploadFileContent(sessionId, file) },
  completeFileUpload(sessionId) { return completeFileUpload(sessionId) },
  initializeUpload(payload) { return initiateFileUpload(payload) },
  confirmUpload(payload) { return completeFileUpload(payload?.uploadSessionId ?? payload?.sessionId ?? payload) },
  cancelUpload() { return notConfigured() },
  getPreviewUrl(file) { return previewFileAsset(file) },
  requestDownload(file) { return downloadFileAsset(file) },
  previewFileAsset(file) { return previewFileAsset(file) },
  downloadFileAsset(file) { return downloadFileAsset(file) },
  previewFileVersion(file, version) { return previewFileVersion(file, version) },
  downloadFileVersion(file, version) { return downloadFileVersion(file, version) },
  addFileToKnowledgePackage() { return notConfigured() },
  removeFileFromKnowledgePackage() { return notConfigured() },
  reorderPackageFiles() { return notConfigured() },
  extractMetadata() {
    return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'API repository is not configured')
  },
}

export function createFileAssetApiRepository({ client = apiClient } = {}) {
  return {
    listFiles(query) {
      return listFileAssets(query, client)
    },
    createFileAsset(payload) {
      return createFileAsset(payload, client)
    },
    initiateFileUpload(payload) {
      return initiateFileUpload(payload, client)
    },
    uploadFileContent(sessionId, file) {
      return uploadFileContent(sessionId, file, client)
    },
    completeFileUpload(sessionId) {
      return completeFileUpload(sessionId, client)
    },
    listFileVersions(file, query) {
      return listFileVersions(file, query, client)
    },
    deleteFileAsset(file, version) {
      return deleteFileAsset(file, version, client)
    },
    setCurrentFileVersion(fileVersionId, version) {
      return setCurrentFileVersion(fileVersionId, version, client)
    },
    previewFileAsset(file) {
      return previewFileAsset(file, client)
    },
    downloadFileAsset(file) {
      return downloadFileAsset(file, client)
    },
    previewFileVersion(file, version) {
      return previewFileVersion(file, version, client)
    },
    downloadFileVersion(file, version) {
      return downloadFileVersion(file, version, client)
    },
  }
}

export async function listFileAssets(query = {}, client = apiClient) {
  const params = new URLSearchParams()
  const page = Number(query.page ?? 1)
  const pageSize = Number(query.pageSize ?? 10)
  const keyword = String(query.keyword ?? '').trim()

  params.set('page', Number.isInteger(page) && page > 0 ? String(page) : '1')
  params.set('pageSize', Number.isInteger(pageSize) && pageSize > 0 ? String(pageSize) : '10')
  params.set('sortBy', query.sortBy ?? 'updatedAt')
  params.set('sortOrder', query.sortOrder ?? 'desc')

  if (keyword) params.set('keyword', keyword)
  if (query.status) params.set('status', query.status)
  if (query.isEnabled !== undefined) params.set('isEnabled', String(Boolean(query.isEnabled)))

  const response = await client.get(`/file-assets?${params.toString()}`)
  const items = readItems(response).map(mapFileAsset)

  return repositorySuccess({
    items,
    total: readTotal(response, items.length),
    page: Number(response?.page ?? response?.meta?.page ?? params.get('page')),
    pageSize: Number(response?.pageSize ?? response?.meta?.pageSize ?? params.get('pageSize')),
  })
}

export async function createFileAsset(payload = {}, client = apiClient) {
  const body = mapCreateFileAssetPayload(payload)
  const created = await client.post('/file-assets', body)

  return repositorySuccess(mapFileAsset(created))
}

export async function initiateFileUpload(payload = {}, client = apiClient) {
  const response = await client.post('/file-uploads/initiate', mapInitiateUploadPayload(payload))

  return repositorySuccess(response)
}

export async function uploadFileContent(sessionId, file, client = apiClient) {
  const formData = new FormData()
  formData.append('file', file)
  const response = await client.put(`/file-uploads/${encodeURIComponent(sessionId)}/content`, formData)

  return repositorySuccess(response)
}

export async function completeFileUpload(sessionId, client = apiClient) {
  const response = await client.post(`/file-uploads/${encodeURIComponent(sessionId)}/complete`, {})

  return repositorySuccess({
    ...response,
    fileAsset: mapFileAsset(response?.fileAsset ?? {}),
    fileVersion: mapFileVersion(response?.fileVersion ?? {}),
  })
}

export async function deleteFileAsset(file = {}, version, client = apiClient) {
  const fileAssetId = readFileAssetId(file)
  if (!fileAssetId) {
    return repositoryFailure(REPOSITORY_ERROR_CODES.FILE_NOT_FOUND, '缺少文件资产 ID，无法删除。')
  }

  const currentVersion = Number(version ?? file.version ?? 1)
  await client.delete(`/file-assets/${encodeURIComponent(fileAssetId)}?version=${encodeURIComponent(currentVersion)}`)
  return repositorySuccess({ fileAssetId })
}

export async function listFileVersions(file = {}, query = {}, client = apiClient) {
  const fileAssetId = readFileAssetId(file)
  if (!fileAssetId) {
    return repositoryFailure(REPOSITORY_ERROR_CODES.FILE_NOT_FOUND, '缺少文件资产 ID，无法查询版本。')
  }

  const params = new URLSearchParams()
  const page = Number(query.page ?? 1)
  const pageSize = Number(query.pageSize ?? 50)
  params.set('fileAssetId', fileAssetId)
  params.set('page', Number.isInteger(page) && page > 0 ? String(page) : '1')
  params.set('pageSize', Number.isInteger(pageSize) && pageSize > 0 ? String(pageSize) : '50')
  params.set('sortBy', query.sortBy ?? 'versionNumber')
  params.set('sortOrder', query.sortOrder ?? 'desc')
  if (query.isCurrent !== undefined) params.set('isCurrent', String(Boolean(query.isCurrent)))

  const response = await client.get(`/file-versions?${params.toString()}`)
  const items = readItems(response).map(mapFileVersion)

  return repositorySuccess({
    items,
    total: readTotal(response, items.length),
    page: Number(response?.page ?? response?.meta?.page ?? params.get('page')),
    pageSize: Number(response?.pageSize ?? response?.meta?.pageSize ?? params.get('pageSize')),
  })
}

export async function setCurrentFileVersion(fileVersionId, version, client = apiClient) {
  const id = String(fileVersionId ?? '').trim()
  if (!id) {
    return repositoryFailure(REPOSITORY_ERROR_CODES.FILE_NOT_FOUND, '缺少文件版本 ID，无法设为当前版本。')
  }

  const response = await client.patch(`/file-versions/${encodeURIComponent(id)}/current`, {
    version: Number(version),
  })

  return repositorySuccess(mapFileVersion(response))
}

export async function downloadFileAsset(file = {}, client = apiClient) {
  const fileAssetId = readFileAssetId(file)
  if (!fileAssetId) {
    return repositoryFailure(REPOSITORY_ERROR_CODES.FILE_NOT_FOUND, '缺少文件资产 ID，无法下载。')
  }

  const response = await client.download(`/file-assets/${encodeURIComponent(fileAssetId)}/download`)

  return repositorySuccess({
    ...response,
    filename: response.filename || file.originalFilename || file.name || file.title || 'download',
    fileAssetId,
  })
}

export async function previewFileAsset(file = {}, client = apiClient) {
  const fileAssetId = readFileAssetId(file)
  if (!fileAssetId) {
    return repositoryFailure(REPOSITORY_ERROR_CODES.FILE_NOT_FOUND, '缺少文件资产 ID，无法预览。')
  }

  const response = await client.download(`/file-assets/${encodeURIComponent(fileAssetId)}/preview`)

  return repositorySuccess({
    ...response,
    filename: response.filename || file.originalFilename || file.name || file.title || 'preview',
    fileAssetId,
  })
}

export async function downloadFileVersion(file = {}, version = {}, client = apiClient) {
  const fileAssetId = readFileAssetId(file)
  const fileVersionId = readFileVersionId(version)
  if (!fileAssetId || !fileVersionId) {
    return repositoryFailure(REPOSITORY_ERROR_CODES.FILE_NOT_FOUND, '缺少文件资产或版本 ID，无法下载。')
  }

  const response = await client.download(`/file-assets/${encodeURIComponent(fileAssetId)}/versions/${encodeURIComponent(fileVersionId)}/download`)

  return repositorySuccess({
    ...response,
    filename: response.filename || version.originalFilename || file.originalFilename || file.name || file.title || 'download',
    fileAssetId,
    fileVersionId,
  })
}

export async function previewFileVersion(file = {}, version = {}, client = apiClient) {
  const fileAssetId = readFileAssetId(file)
  const fileVersionId = readFileVersionId(version)
  if (!fileAssetId || !fileVersionId) {
    return repositoryFailure(REPOSITORY_ERROR_CODES.FILE_NOT_FOUND, '缺少文件资产或版本 ID，无法预览。')
  }

  const response = await client.download(`/file-assets/${encodeURIComponent(fileAssetId)}/versions/${encodeURIComponent(fileVersionId)}/preview`)

  return repositorySuccess({
    ...response,
    filename: response.filename || version.originalFilename || file.originalFilename || file.name || file.title || 'preview',
    fileAssetId,
    fileVersionId,
  })
}

function mapInitiateUploadPayload(payload = {}) {
  const originalFilename = String(payload.originalFilename ?? payload.fileName ?? '').trim()
  const extension = normalizeExtension(payload.extension || inferExtension(originalFilename))
  const displayName = normalizeOptionalText(payload.displayName ?? payload.name)
  const description = normalizeOptionalText(payload.description)
  const targetFileAssetId = normalizeOptionalText(payload.targetFileAssetId)
  const changeLog = normalizeOptionalText(payload.changeLog)
  const duplicateResolution = normalizeOptionalText(payload.duplicateResolution)

  return {
    originalFilename,
    mimeType: String(payload.mimeType ?? '').trim() || inferMimeType(extension),
    size: Number(payload.size ?? payload.fileSize ?? 0),
    extension,
    ...(displayName ? { displayName } : {}),
    ...(description ? { description } : {}),
    ...(targetFileAssetId ? { targetFileAssetId } : {}),
    ...(changeLog ? { changeLog } : {}),
    ...(duplicateResolution ? { duplicateResolution } : {}),
  }
}

function readItems(response) {
  if (Array.isArray(response)) return response
  return Array.isArray(response?.items) ? response.items : []
}

function readTotal(response, fallback) {
  const total = Number(response?.total ?? response?.meta?.total)
  return Number.isFinite(total) ? total : fallback
}

function mapFileAsset(item = {}) {
  const extension = item.extension || inferExtension(item.originalFilename || item.name)

  return {
    ...item,
    id: item.id ?? '',
    fileAssetId: item.id ?? item.fileAssetId ?? '',
    title: item.name ?? item.originalFilename ?? '未命名文件资产',
    name: item.name ?? item.originalFilename ?? '未命名文件资产',
    displayName: item.name ?? item.originalFilename ?? '未命名文件资产',
    originalFilename: item.originalFilename ?? item.name ?? '',
    format: extension || item.mimeType || 'file',
    extension,
    fileSize: item.size ?? 0,
    size: item.size ?? 0,
    storageProvider: item.storageType ?? item.storageProvider ?? '',
    objectKey: item.storageKey ?? item.objectKey ?? '',
    updatedAt: item.updatedAt ?? '',
    status: String(item.status ?? '').toLowerCase(),
    owner: item.owner ?? '',
    description: item.description ?? '',
  }
}

function mapFileVersion(item = {}) {
  const extension = item.extension || inferExtension(item.originalFilename || item.name)

  return {
    ...item,
    id: item.id ?? item.fileVersionId ?? '',
    fileVersionId: item.id ?? item.fileVersionId ?? '',
    fileAssetId: item.fileAssetId ?? '',
    versionNumber: Number(item.versionNumber ?? item.versionNo ?? 1),
    versionNo: Number(item.versionNumber ?? item.versionNo ?? 1),
    originalFilename: item.originalFilename ?? '',
    extension,
    format: extension || item.mimeType || 'file',
    mimeType: item.mimeType ?? '',
    size: item.size ?? item.fileSize ?? 0,
    fileSize: item.size ?? item.fileSize ?? 0,
    storageType: item.storageType ?? '',
    checksum: item.checksum ?? '',
    changeLog: item.changeLog ?? '',
    isCurrent: Boolean(item.isCurrent),
    createdBy: item.createdBy ?? '',
    createdAt: item.createdAt ?? '',
    updatedAt: item.updatedAt ?? item.createdAt ?? '',
    version: Number(item.version ?? 1),
  }
}

function readFileAssetId(file = {}) {
  return String(file.fileAssetId ?? file.id ?? '').trim()
}

function readFileVersionId(version = {}) {
  return String(version.fileVersionId ?? version.id ?? '').trim()
}

function mapCreateFileAssetPayload(payload = {}) {
  const name = String(payload.name ?? '').trim()
  const originalFilename = String(payload.originalFilename ?? payload.fileName ?? name).trim()
  const extension = normalizeExtension(payload.extension || inferExtension(originalFilename))
  const mimeType = String(payload.mimeType ?? '').trim() || inferMimeType(extension)
  const owner = String(payload.owner ?? '').trim()
  const size = Number(payload.size ?? payload.fileSize ?? 0)
  const storageType = String(payload.storageType ?? 'METADATA_ONLY').trim()
  const storageKey = String(payload.storageKey ?? createMetadataStorageKey(originalFilename || name, extension)).trim()

  return {
    name,
    originalFilename,
    extension,
    mimeType,
    size: Number.isFinite(size) ? Math.max(0, Math.trunc(size)) : 0,
    storageType,
    storageKey,
    checksum: normalizeOptionalText(payload.checksum),
    status: normalizeFileAssetStatus(payload.status),
    owner,
    description: normalizeOptionalText(payload.description),
    isEnabled: payload.isEnabled === undefined ? true : Boolean(payload.isEnabled),
  }
}

function createMetadataStorageKey(filename, extension) {
  const baseName = String(filename ?? 'file')
    .trim()
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'file'
  const suffix = extension ? `.${extension}` : ''

  return `metadata-only/${Date.now()}-${baseName}${suffix}`
}

function normalizeExtension(value) {
  return String(value ?? '')
    .trim()
    .replace(/^\./, '')
    .toLowerCase()
}

function normalizeFileAssetStatus(value) {
  const status = String(value ?? 'ACTIVE').trim().toUpperCase()
  if (status === 'ARCHIVED') return 'ARCHIVED'
  if (status === 'DISABLED') return 'DISABLED'
  return 'ACTIVE'
}

function normalizeOptionalText(value) {
  const text = String(value ?? '').trim()
  return text || undefined
}

function inferMimeType(extension) {
  const normalized = normalizeExtension(extension)
  const mimeTypes = {
    pdf: 'application/pdf',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    mp4: 'video/mp4',
    txt: 'text/plain',
    md: 'text/markdown',
  }

  return mimeTypes[normalized] ?? 'application/octet-stream'
}

function inferExtension(value) {
  const text = String(value ?? '')
  if (!text.includes('.')) return ''
  return text.split('.').pop().toLowerCase()
}

function notConfigured() {
  return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'API repository is not configured')
}
