/**
 * ------------------------------------------------------------------
 * File Name   : maintenanceFormUtils.js
 * Module      : 工具层
 * Description : 封装资料维护页表单初始值和保存前的数据标准化。
 * Responsibilities :
 *   - 创建知识包、产品和包内文件的表单默认值。
 *   - 标准化知识包和包内文件保存载荷。
 *   - 将 Store 返回的知识包补齐为维护页可展示结构。
 *
 * Dependencies :
 *   - fileUtils
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { inferFileSource } from './fileUtils.js'
import { createId, normalizeFile } from '../mappers/fileMapper.js'

export function createEmptyPackageForm(scenes, ipsItems, products) {
  const defaultProduct = products[0]

  return {
    code: '',
    name: '',
    sceneId: scenes[0]?.id ?? '',
    ipsId: defaultProduct?.ipsId ?? ipsItems[0]?.id ?? '',
    productId: defaultProduct?.id ?? '',
    workflowStageId: '',
    workflowTaskId: '',
    tags: '',
    description: '',
    owner: '',
    status: 'active',
    documents: [],
  }
}

export function createEmptyProductForm(ipsId, productName = '') {
  return {
    productName,
    ipsId,
    categoryName: '',
    description: '',
    tags: '',
    owner: '',
    status: 'active',
  }
}

export function createEmptyPackageFileForm() {
  return {
    fileAssetId: '',
    fileVersionId: '',
    title: '',
    name: '',
    originalFilename: '',
    displayName: '',
    format: '',
    mimeType: '',
    extension: '',
    size: '',
    fileSize: '',
    fileHash: '',
    materialTypeId: '',
    versionNo: 1,
    uploadStatus: 'pending',
    previewStatus: 'unavailable',
    virusScanStatus: 'skipped',
    downloadPermission: 'department',
    lastModified: '',
    description: '',
    tags: '',
    fileSource: 'internal_link',
    url: '',
    storageProvider: 'metadata-only',
    objectKey: '',
    previewUrl: '',
    downloadUrl: '',
    uploadedBy: '',
    owner: '',
    updatedAt: new Date().toISOString().slice(0, 10),
    status: 'active',
  }
}

export function normalizePackagePayload(formData) {
  const documents = formData.documents ?? []

  return {
    ...formData,
    code: String(formData.code ?? '').trim(),
    documentTypeId: formData.workflowStageId || null,
    documents,
    files: documents,
    tags: String(formData.tags ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
  }
}

export function normalizePackageUpdatePayload(formData) {
  const payload = { ...normalizePackagePayload(formData) }
  delete payload.code
  delete payload.documents
  delete payload.files

  return payload
}

export function normalizePackageFilePayload(fileDraft, knowledgePackageId = '') {
  const name = fileDraft.name || fileDraft.title || '未命名文件'
  const lastModified = fileDraft.lastModified || `${fileDraft.updatedAt}T00:00:00.000Z`

  return normalizeFile({
    ...fileDraft,
    id: fileDraft.id || `pkg-file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    knowledgePackageId,
    fileAssetId: fileDraft.fileAssetId || createId('file-asset'),
    fileVersionId: fileDraft.fileVersionId || createId('file-version'),
    name,
    title: fileDraft.title || name,
    displayName: fileDraft.displayName || fileDraft.title || name,
    originalFilename: fileDraft.originalFilename || name,
    format: fileDraft.format || 'link',
    extension: fileDraft.extension || fileDraft.format || 'link',
    size: Number(fileDraft.size) || fileDraft.size || 0,
    fileSize: Number(fileDraft.fileSize || fileDraft.size) || fileDraft.fileSize || fileDraft.size || 0,
    lastModified,
    updatedAt: fileDraft.updatedAt || lastModified.slice(0, 10),
    description: fileDraft.description ?? '',
    tags: normalizeTagInput(fileDraft.tags),
    materialTypeId: fileDraft.materialTypeId ?? '',
    mimeType: fileDraft.mimeType ?? '',
    fileHash: fileDraft.fileHash ?? '',
    versionNo: Number(fileDraft.versionNo) || 1,
    uploadStatus: fileDraft.uploadStatus ?? 'pending',
    previewStatus: fileDraft.previewStatus ?? 'unavailable',
    virusScanStatus: fileDraft.virusScanStatus ?? 'skipped',
    downloadPermission: fileDraft.downloadPermission ?? 'department',
    fileSource: fileDraft.fileSource || inferFileSource(fileDraft.url),
    url: fileDraft.url ?? '',
    storageProvider: fileDraft.storageProvider ?? 'metadata-only',
    objectKey: fileDraft.objectKey ?? '',
    previewUrl: fileDraft.previewUrl ?? '',
    downloadUrl: fileDraft.downloadUrl ?? fileDraft.url ?? '',
    uploadedBy: fileDraft.uploadedBy ?? fileDraft.owner ?? '',
    status: fileDraft.status ?? 'active',
  }, knowledgePackageId)
}

export function normalizeUploadedFilePayload(fileData, index, knowledgePackageId = '') {
  const name = fileData.name ?? fileData.fileName ?? '未命名文件'
  const lastModified = fileData.lastModified ?? new Date().toISOString()

  return normalizeFile({
    ...fileData,
    id: `${fileData.id ?? `local-file-${Date.now()}`}-${index}`,
    knowledgePackageId,
    fileAssetId: fileData.fileAssetId ?? createId('file-asset'),
    fileVersionId: fileData.fileVersionId ?? createId('file-version'),
    name,
    title: name,
    displayName: fileData.displayName ?? name,
    originalFilename: fileData.originalFilename ?? name,
    format: fileData.format ?? fileData.fileFormat ?? 'file',
    extension: fileData.extension ?? fileData.fileFormat ?? fileData.format ?? '',
    size: fileData.size ?? 0,
    fileSize: fileData.fileSize ?? fileData.size ?? 0,
    fileHash: fileData.fileHash ?? '',
    materialTypeId: fileData.materialTypeId ?? '',
    mimeType: fileData.mimeType ?? '',
    versionNo: fileData.versionNo ?? 1,
    uploadStatus: fileData.uploadStatus ?? 'pending',
    previewStatus: fileData.previewStatus ?? 'unavailable',
    virusScanStatus: fileData.virusScanStatus ?? 'skipped',
    downloadPermission: fileData.downloadPermission ?? 'department',
    lastModified,
    description: '',
    tags: [],
    fileSource: fileData.fileSource ?? 'uploaded_file',
    url: fileData.url ?? '',
    storageProvider: fileData.storageProvider ?? 'metadata-only',
    objectKey: fileData.objectKey ?? '',
    previewUrl: fileData.previewUrl ?? '',
    downloadUrl: fileData.downloadUrl ?? '',
    uploadedBy: fileData.uploadedBy ?? '',
    owner: '',
    updatedAt: fileData.updatedAt ?? lastModified.slice(0, 10),
    status: fileData.status ?? 'active',
  }, knowledgePackageId)
}

export function normalizeTagInput(value) {
  if (Array.isArray(value)) return value

  return String(value ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function hydrateManagedPackage(item, scenes, products, workflowStages, workflowTasks) {
  const scene = scenes.find((entry) => entry.id === item.sceneId)
  const product = products.find((entry) => entry.id === item.productId)
  const workflowStageId = item.workflowStageId ?? item.documentTypeId ?? ''
  const workflowTaskId = item.workflowTaskId ?? ''
  const workflowStage = workflowStages.find((entry) => entry.id === workflowStageId)
  const workflowTask = workflowTasks.find((entry) => entry.id === workflowTaskId)

  return {
    ...item,
    workflowStageId,
    workflowTaskId,
    documentTypeId: workflowStageId,
    scene,
    product,
    documentType: workflowStage,
    workflowStage,
    workflowTask,
    sceneName: scene?.name ?? '未知场景',
    productName: product?.name ?? '未知产品',
    productGroupName: product?.groupName ?? '未分组',
    documentTypeName: workflowStage?.name ?? '未指定',
    workflowStageName: workflowStage?.name ?? '未指定',
    workflowTaskName: workflowTask?.name ?? '未指定',
    owner: item.owner ?? '',
    status: item.status ?? 'active',
    fileCount: (item.documents ?? item.files ?? []).length,
  }
}

export function normalizeSearchText(value) {
  return String(value ?? '').trim().toLowerCase()
}
