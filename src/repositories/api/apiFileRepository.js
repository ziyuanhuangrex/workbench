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
  deleteFileAsset() { return notConfigured() },
  listFileVersions() { return [] },
  createFileVersion() { return notConfigured() },
  deleteFileVersion() { return notConfigured() },
  initiateFileUpload(payload) { return initiateFileUpload(payload) },
  uploadFileContent(sessionId, file) { return uploadFileContent(sessionId, file) },
  completeFileUpload(sessionId) { return completeFileUpload(sessionId) },
  initializeUpload(payload) { return initiateFileUpload(payload) },
  confirmUpload(payload) { return completeFileUpload(payload?.uploadSessionId ?? payload?.sessionId ?? payload) },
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
  })
}

function mapInitiateUploadPayload(payload = {}) {
  const originalFilename = String(payload.originalFilename ?? payload.fileName ?? '').trim()
  const extension = normalizeExtension(payload.extension || inferExtension(originalFilename))

  return {
    originalFilename,
    mimeType: String(payload.mimeType ?? '').trim() || inferMimeType(extension),
    size: Number(payload.size ?? payload.fileSize ?? 0),
    extension,
    displayName: normalizeOptionalText(payload.displayName ?? payload.name),
    description: normalizeOptionalText(payload.description),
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
