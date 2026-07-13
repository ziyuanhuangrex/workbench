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

export function createEmptyPackageForm(scenes, ipsItems, products) {
  const defaultProduct = products[0]

  return {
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
    title: '',
    name: '',
    format: '',
    size: '',
    lastModified: '',
    description: '',
    tags: '',
    fileSource: 'internal_link',
    url: '',
    owner: '',
    updatedAt: new Date().toISOString().slice(0, 10),
    status: 'active',
  }
}

export function normalizePackagePayload(formData) {
  const documents = formData.documents ?? []

  return {
    ...formData,
    documentTypeId: formData.workflowStageId || '',
    documents,
    files: documents,
    tags: String(formData.tags ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
  }
}

export function normalizePackageFilePayload(fileDraft, knowledgePackageId = '') {
  const name = fileDraft.name || fileDraft.title || '未命名文件'
  const lastModified = fileDraft.lastModified || `${fileDraft.updatedAt}T00:00:00.000Z`

  return {
    ...fileDraft,
    id: `pkg-file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    knowledgePackageId,
    name,
    title: fileDraft.title || name,
    format: fileDraft.format || 'link',
    size: Number(fileDraft.size) || fileDraft.size || 0,
    lastModified,
    updatedAt: fileDraft.updatedAt || lastModified.slice(0, 10),
    description: fileDraft.description ?? '',
    tags: normalizeTagInput(fileDraft.tags),
    fileSource: fileDraft.fileSource || inferFileSource(fileDraft.url),
    url: fileDraft.url ?? '',
    status: fileDraft.status ?? 'active',
  }
}

export function normalizeUploadedFilePayload(fileData, index, knowledgePackageId = '') {
  const name = fileData.name ?? fileData.fileName ?? '未命名文件'
  const lastModified = fileData.lastModified ?? new Date().toISOString()

  return {
    id: `${fileData.id ?? `local-file-${Date.now()}`}-${index}`,
    knowledgePackageId,
    name,
    title: name,
    format: fileData.format ?? fileData.fileFormat ?? 'file',
    size: fileData.size ?? 0,
    lastModified,
    description: '',
    tags: [],
    fileSource: fileData.fileSource ?? 'uploaded_file',
    url: fileData.url ?? '',
    owner: '',
    updatedAt: fileData.updatedAt ?? lastModified.slice(0, 10),
    status: fileData.status ?? 'active',
  }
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
    documentTypeName: workflowStage?.name ?? '全部',
    workflowStageName: workflowStage?.name ?? '全部',
    workflowTaskName: workflowTask?.name ?? '全部',
    owner: item.owner ?? '',
    status: item.status ?? 'active',
    fileCount: (item.documents ?? item.files ?? []).length,
  }
}

export function normalizeSearchText(value) {
  return String(value ?? '').trim().toLowerCase()
}
