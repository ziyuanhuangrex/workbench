/**
 * ------------------------------------------------------------------
 * File Name   : apiKnowledgePackageRepository.js
 * Module      : Repository Layer
 * Description : 提供内网 API 知识包和包内文件关系调用能力。
 * Responsibilities :
 *   - 提供知识包详情只读 API 访问方法。
 *   - 提供知识包新增、编辑、软删除和包内文件关系 API 访问方法。
 *   - 在未配置 API 时明确返回未启用错误。
 *   - 不影响当前 local 数据源路径。
 *
 * Dependencies :
 *   - apiClient
 *   - repositoryError
 *
 * Future :
 *   - 未来可基于 appConfig.apiBaseUrl 接入公司内网 API。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { REPOSITORY_ERROR_CODES, repositoryFailure, repositorySuccess } from '../../errors/repositoryError.js'
import { ApiRequestError } from '../../api/apiErrors.js'
import { mapKnowledgePackageDetail } from '../../mappers/knowledgePackageDetailMapper.js'
import { apiClient } from '../../services/apiClient.js'

function notConfigured() {
  return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'API repository is not configured')
}

export const apiKnowledgePackageRepository = {
  getAll() { return [] },
  getById() { return null },
  getKnowledgePackageDetail(id) {
    return getKnowledgePackageDetail(id)
  },
  create(payload) { return createKnowledgePackage(payload) },
  update(id, payload) { return updateKnowledgePackage(id, payload) },
  delete(id, payload) { return deleteKnowledgePackage(id, payload) },
  addFiles(packageId, files) { return addFilesToKnowledgePackage(packageId, files) },
  updateFile(packageId, fileId, updates) { return updatePackageFile(packageId, fileId, updates) },
  addFileToKnowledgePackage(packageId, file) { return addFilesToKnowledgePackage(packageId, [file]) },
  removeFileFromKnowledgePackage(packageId, fileId, payload) { return removeFileFromKnowledgePackage(packageId, fileId, payload) },
  reorderPackageFiles(packageId, files) { return reorderPackageFiles(packageId, files) },
  deleteFile(packageId, fileId, payload) { return removeFileFromKnowledgePackage(packageId, fileId, payload) },
  reset() { return resetDemoKnowledgePackages() },
  subscribe() { return () => {} },
}

export function createKnowledgePackageApiRepository({ client = apiClient } = {}) {
  return {
    getKnowledgePackageDetail(id) {
      return getKnowledgePackageDetail(id, client)
    },
    create(payload) {
      return createKnowledgePackage(payload, client)
    },
    update(id, payload) {
      return updateKnowledgePackage(id, payload, client)
    },
    delete(id, payload) {
      return deleteKnowledgePackage(id, payload, client)
    },
    addFiles(packageId, files) {
      return addFilesToKnowledgePackage(packageId, files, client)
    },
    updateFile(packageId, fileId, updates) {
      return updatePackageFile(packageId, fileId, updates, client)
    },
    removeFileFromKnowledgePackage(packageId, fileId, payload) {
      return removeFileFromKnowledgePackage(packageId, fileId, payload, client)
    },
    reorderPackageFiles(packageId, files) {
      return reorderPackageFiles(packageId, files, client)
    },
    reset() {
      return resetDemoKnowledgePackages(client)
    },
  }
}

export function resetDemoKnowledgePackages(client = apiClient) {
  return client.post('/demo-data/knowledge-packages/reset')
}

export async function getKnowledgePackageDetail(id, client = apiClient) {
  const normalizedId = String(id ?? '').trim()

  if (!normalizedId) {
    throw new ApiRequestError('Knowledge package id is required', {
      code: 'INVALID_KNOWLEDGE_PACKAGE_ID',
    })
  }

  const detail = await client.get(`/knowledge-packages/${encodeURIComponent(normalizedId)}`)
  const packageFiles = await listPackageFiles(normalizedId, client)

  return mergePackageFileVersions(detail, packageFiles)
}

export async function createKnowledgePackage(payload, client = apiClient) {
  const body = mapCreatePayload(payload)
  const created = await client.post('/knowledge-packages', body)

  return repositorySuccess(mapCreatedKnowledgePackage(created))
}

export async function updateKnowledgePackage(id, payload, client = apiClient) {
  const normalizedId = String(id ?? '').trim()
  if (!normalizedId) {
    throw new ApiRequestError('Knowledge package id is required', {
      code: 'INVALID_KNOWLEDGE_PACKAGE_ID',
    })
  }

  const body = mapUpdatePayload(payload)
  const updated = await client.put(`/knowledge-packages/${encodeURIComponent(normalizedId)}`, body)

  return repositorySuccess(mapCreatedKnowledgePackage(updated))
}

export async function deleteKnowledgePackage(id, payload = {}, client = apiClient) {
  const normalizedId = String(id ?? '').trim()
  if (!normalizedId) {
    throw new ApiRequestError('Knowledge package id is required', {
      code: 'INVALID_KNOWLEDGE_PACKAGE_ID',
    })
  }

  const version = Number(typeof payload === 'object' ? payload.version : payload)
  if (!Number.isInteger(version) || version < 1) {
    throw new ApiRequestError('Knowledge package version is required', {
      code: 'INVALID_KNOWLEDGE_PACKAGE_VERSION',
    })
  }

  await client.delete(`/knowledge-packages/${encodeURIComponent(normalizedId)}?version=${encodeURIComponent(String(version))}`)

  return repositorySuccess({ id: normalizedId, version })
}

export async function addFilesToKnowledgePackage(packageId, files = [], client = apiClient) {
  const normalizedPackageId = requirePackageId(packageId)
  const normalizedFiles = Array.isArray(files) ? files : []

  if (normalizedFiles.length === 0) {
    throw new ApiRequestError('Package file payload is required', {
      code: 'INVALID_PACKAGE_FILE_PAYLOAD',
    })
  }

  await Promise.all(normalizedFiles.map((file, index) =>
    client.post('/package-files', mapCreatePackageFilePayload(normalizedPackageId, file, index)),
  ))

  return repositorySuccess(await getFrontendPackageDetail(normalizedPackageId, client))
}

export async function updatePackageFile(packageId, fileId, updates = {}, client = apiClient) {
  const normalizedPackageId = requirePackageId(packageId)
  const normalizedFileId = requirePackageFileId(fileId)
  const body = mapUpdatePackageFilePayload(updates)

  await client.put(`/package-files/${encodeURIComponent(normalizedFileId)}`, body)

  return repositorySuccess(await getFrontendPackageDetail(normalizedPackageId, client))
}

export async function removeFileFromKnowledgePackage(packageId, fileId, payload = {}, client = apiClient) {
  const normalizedPackageId = requirePackageId(packageId)
  const normalizedFileId = requirePackageFileId(fileId)
  const version = readVersion(payload)

  await client.delete(`/package-files/${encodeURIComponent(normalizedFileId)}?version=${encodeURIComponent(String(version))}`)

  return repositorySuccess(await getFrontendPackageDetail(normalizedPackageId, client))
}

export async function reorderPackageFiles(packageId, files = [], client = apiClient) {
  const normalizedPackageId = requirePackageId(packageId)
  const normalizedFiles = Array.isArray(files) ? files : []

  if (normalizedFiles.length === 0) {
    throw new ApiRequestError('Package file reorder payload is required', {
      code: 'INVALID_PACKAGE_FILE_PAYLOAD',
    })
  }

  await Promise.all(normalizedFiles.map((file, index) => {
    const id = requirePackageFileId(file?.id ?? file?.packageFileId)
    const version = readVersion(file)
    return client.patch(`/package-files/${encodeURIComponent(id)}/sort-order`, {
      sortOrder: index,
      version,
    })
  }))

  return repositorySuccess(await getFrontendPackageDetail(normalizedPackageId, client))
}

export async function listPackageFiles(knowledgePackageId, client = apiClient) {
  const normalizedPackageId = requirePackageId(knowledgePackageId)
  const response = await client.get(`/package-files?knowledgePackageId=${encodeURIComponent(normalizedPackageId)}&page=1&pageSize=100&sortBy=sortOrder&sortOrder=asc`)

  return readItems(response)
}

function mapCreatePayload(payload = {}) {
  const code = String(payload.code ?? '').trim()
  const name = String(payload.name ?? '').trim()
  const owner = String(payload.owner ?? '').trim()

  if (!code) {
    throw new ApiRequestError('Knowledge package code is required', {
      code: 'INVALID_KNOWLEDGE_PACKAGE_CODE',
    })
  }

  if (!name) {
    throw new ApiRequestError('Knowledge package name is required', {
      code: 'INVALID_KNOWLEDGE_PACKAGE_NAME',
    })
  }

  const businessStageId = readOptionalRelation(payload, ['businessStageId', 'workflowStageId', 'documentTypeId'])
  const materialTypeId = readOptionalRelation(payload, ['materialTypeId'])

  return {
    code,
    name,
    description: payload.description ?? undefined,
    owner,
    businessSceneId: payload.businessSceneId ?? payload.sceneId,
    businessStageId,
    productId: payload.productId,
    materialTypeId: materialTypeId !== undefined ? materialTypeId : readOptionalWorkflowTask(payload),
    status: normalizeApiStatus(payload.status),
    isEnabled: payload.isEnabled === undefined ? true : Boolean(payload.isEnabled),
  }
}

function mapUpdatePayload(payload = {}) {
  const version = Number(payload.version)
  if (!Number.isInteger(version) || version < 1) {
    throw new ApiRequestError('Knowledge package version is required', {
      code: 'INVALID_KNOWLEDGE_PACKAGE_VERSION',
    })
  }

  const name = String(payload.name ?? '').trim()
  const owner = String(payload.owner ?? '').trim()

  const businessStageId = readOptionalRelation(payload, ['businessStageId', 'workflowStageId', 'documentTypeId'])
  const materialTypeId = readOptionalRelation(payload, ['materialTypeId'])
  const workflowTaskId = readOptionalWorkflowTask(payload)

  return {
    ...(name ? { name } : {}),
    description: payload.description ?? undefined,
    ...(owner ? { owner } : {}),
    businessSceneId: payload.businessSceneId ?? payload.sceneId,
    ...(businessStageId !== undefined ? { businessStageId } : {}),
    productId: payload.productId,
    ...(materialTypeId !== undefined || workflowTaskId !== undefined
      ? { materialTypeId: materialTypeId ?? workflowTaskId }
      : {}),
    status: payload.status === undefined ? undefined : normalizeApiStatus(payload.status),
    isEnabled: payload.isEnabled === undefined ? undefined : Boolean(payload.isEnabled),
    sortOrder: payload.sortOrder === undefined ? undefined : Number(payload.sortOrder),
    version,
  }
}

function readOptionalRelation(payload, keys) {
  const key = keys.find((candidate) => Object.prototype.hasOwnProperty.call(payload, candidate))
  if (!key) return undefined
  const value = payload[key]
  return value === null || String(value ?? '').trim() === '' ? null : String(value).trim()
}

function readOptionalWorkflowTask(payload) {
  if (!Object.prototype.hasOwnProperty.call(payload, 'workflowTaskId')) return undefined
  return extractMaterialTypeId(payload.workflowTaskId) || null
}

function mapCreatePackageFilePayload(knowledgePackageId, file = {}, index = 0) {
  const fileAssetId = String(file.fileAssetId ?? '').trim()
  if (!fileAssetId) {
    throw new ApiRequestError('File asset id is required', {
      code: 'INVALID_FILE_ASSET_ID',
    })
  }

  return {
    knowledgePackageId,
    fileAssetId,
    displayName: file.searchTitle || undefined,
    sortOrder: Number.isFinite(Number(file.sortOrder)) ? Number(file.sortOrder) : index,
    isRequired: Boolean(file.isRequired),
    note: file.searchDescription ?? undefined,
    tags: normalizeTags(file.tags),
    createdBy: String(file.createdBy ?? file.uploadedBy ?? file.owner ?? 'frontend-maintenance').trim() || 'frontend-maintenance',
  }
}

function mapUpdatePackageFilePayload(updates = {}) {
  return {
    displayName: updates.searchTitle ?? updates.displayName ?? updates.title ?? updates.name ?? undefined,
    sortOrder: updates.sortOrder === undefined ? undefined : Number(updates.sortOrder),
    isRequired: updates.isRequired === undefined ? undefined : Boolean(updates.isRequired),
    note: updates.searchDescription ?? updates.note ?? updates.description ?? undefined,
    tags: updates.tags === undefined ? undefined : normalizeTags(updates.tags),
    version: readVersion(updates),
  }
}

function normalizeTags(value) {
  const tags = Array.isArray(value) ? value : String(value ?? '').split(',')
  return [...new Set(tags.map((tag) => String(tag).trim()).filter(Boolean))]
}

async function getFrontendPackageDetail(packageId, client) {
  const detail = await getKnowledgePackageDetail(packageId, client)
  return mapKnowledgePackageDetail(detail)
}

function mergePackageFileVersions(detail = {}, packageFiles = []) {
  const packageFilesById = new Map(packageFiles.map((item) => [item.id, item]))
  const files = Array.isArray(detail.files)
    ? detail.files.map((file) => {
      const packageFile = packageFilesById.get(file.packageFileId ?? file.id)
      if (!packageFile) return file

      return {
        ...file,
        id: file.packageFileId ?? file.id,
        packageFileId: file.packageFileId ?? file.id,
        fileAssetId: packageFile.fileAssetId,
        version: packageFile.version,
        sortOrder: packageFile.sortOrder,
        isRequired: packageFile.isRequired,
        note: packageFile.note,
      }
    })
    : []

  return {
    ...detail,
    files,
    fileCount: detail.fileCount ?? files.length,
  }
}

function readItems(response) {
  if (Array.isArray(response)) return response
  return Array.isArray(response?.items) ? response.items : []
}

function requirePackageId(value) {
  const normalized = String(value ?? '').trim()
  if (!normalized) {
    throw new ApiRequestError('Knowledge package id is required', {
      code: 'INVALID_KNOWLEDGE_PACKAGE_ID',
    })
  }
  return normalized
}

function requirePackageFileId(value) {
  const normalized = String(value ?? '').trim()
  if (!normalized) {
    throw new ApiRequestError('Package file id is required', {
      code: 'INVALID_PACKAGE_FILE_ID',
    })
  }
  return normalized
}

function readVersion(value = {}) {
  const version = Number(typeof value === 'object' ? value.version : value)
  if (!Number.isInteger(version) || version < 1) {
    throw new ApiRequestError('Package file version is required', {
      code: 'INVALID_PACKAGE_FILE_VERSION',
    })
  }
  return version
}

function extractMaterialTypeId(value) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  return text.includes(':') ? text.split(':').pop() : text
}

function normalizeApiStatus(value) {
  const status = String(value ?? 'DRAFT').trim().toUpperCase()
  if (status === 'ACTIVE') return 'ACTIVE'
  if (status === 'ARCHIVED' || status === 'BACKUP') return 'ARCHIVED'
  return 'DRAFT'
}

function mapCreatedKnowledgePackage(item = {}) {
  return {
    ...item,
    sceneId: item.businessSceneId ?? '',
    workflowStageId: item.businessStageId ?? '',
    workflowTaskId: item.businessStageId && item.materialTypeId ? `${item.businessStageId}:${item.materialTypeId}` : item.materialTypeId ?? '',
    documentTypeId: item.businessStageId ?? '',
    productId: item.productId ?? '',
    status: String(item.status ?? '').toLowerCase(),
    documents: [],
    files: [],
    fileCount: 0,
  }
}
