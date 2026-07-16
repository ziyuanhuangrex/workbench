/**
 * ------------------------------------------------------------------
 * File Name   : searchResultMapper.js
 * Module      : Mapper Layer
 * Description : 将后端 Search API 结果转换为前端稳定知识包模型。
 * Responsibilities :
 *   - 屏蔽 Prisma Relation 原始结构。
 *   - 保留页面展示所需的知识包、维度和文件字段。
 *   - 避免暴露 storageKey、storageType 和历史版本列表。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可扩展更多只读检索 ViewModel 字段。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

function normalizeDate(value) {
  if (!value) return ''
  return typeof value === 'string' ? value : String(value)
}

function mapSummary(value) {
  if (!value || typeof value !== 'object') return null
  return {
    id: value.id ?? '',
    code: value.code ?? '',
    name: value.name ?? '',
  }
}

function mapFileAsset(value) {
  if (!value || typeof value !== 'object') return null
  return {
    id: value.id ?? '',
    name: value.name ?? '',
    originalFilename: value.originalFilename ?? '',
    extension: value.extension ?? '',
    mimeType: value.mimeType ?? '',
    status: value.status ?? '',
    isEnabled: Boolean(value.isEnabled),
  }
}

function mapCurrentVersion(value) {
  if (!value || typeof value !== 'object') return null
  return {
    id: value.id ?? '',
    versionNumber: value.versionNumber ?? null,
    originalFilename: value.originalFilename ?? '',
    extension: value.extension ?? '',
    mimeType: value.mimeType ?? '',
    size: value.size === undefined || value.size === null ? '' : String(value.size),
    checksum: value.checksum ?? null,
    createdAt: normalizeDate(value.createdAt),
  }
}

function mapSearchFile(file = {}) {
  const fileAsset = mapFileAsset(file.fileAsset)
  const currentVersion = mapCurrentVersion(file.currentVersion)
  const displayName = file.displayName ?? fileAsset?.name ?? fileAsset?.originalFilename ?? '未命名文件'

  return {
    id: file.packageFileId ?? file.id ?? fileAsset?.id ?? displayName,
    packageFileId: file.packageFileId ?? file.id ?? '',
    displayName,
    name: displayName,
    title: displayName,
    sortOrder: file.sortOrder ?? 0,
    isRequired: Boolean(file.isRequired),
    note: file.note ?? null,
    fileAsset,
    currentVersion,
    format: currentVersion?.extension || fileAsset?.extension || 'file',
    type: currentVersion?.extension || fileAsset?.extension || 'file',
    owner: '',
    updatedAt: currentVersion?.createdAt ?? '',
    status: fileAsset?.status ?? '',
    storageStatus: currentVersion ? 'available' : 'metadata-only',
    url: '',
  }
}

export function mapSearchKnowledgePackage(item = {}) {
  const businessScene = mapSummary(item.businessScene)
  const businessStage = mapSummary(item.businessStage)
  const product = item.product
    ? {
        ...mapSummary(item.product),
        category: item.product.category ?? '',
      }
    : null
  const materialType = mapSummary(item.materialType)
  const files = Array.isArray(item.files) ? item.files.map(mapSearchFile) : []

  return {
    id: item.id ?? '',
    code: item.code ?? '',
    name: item.name ?? '未命名知识包',
    description: item.description ?? '',
    owner: item.owner ?? '',
    status: item.status ?? '',
    sortOrder: item.sortOrder ?? 0,
    isEnabled: Boolean(item.isEnabled),
    createdAt: normalizeDate(item.createdAt),
    updatedAt: normalizeDate(item.updatedAt),
    version: item.version ?? null,
    businessScene,
    businessStage,
    product,
    materialType,
    files,
    documents: files,
    fileCount: item.fileCount ?? files.length,
    sceneId: businessScene?.id ?? '',
    workflowStageId: businessStage?.id ?? '',
    workflowTaskId: materialType?.id ?? '',
    productId: product?.id ?? '',
    sceneName: businessScene?.name ?? '未知场景',
    workflowStageName: businessStage?.name ?? '未知阶段',
    workflowTaskName: materialType?.name ?? '全部',
    productName: product?.name ?? '未知产品',
    productGroupName: product?.category ?? '',
    ipsName: '',
    tags: [],
  }
}

export function mapSearchResponse(response = {}) {
  const items = Array.isArray(response.items) ? response.items.map(mapSearchKnowledgePackage) : []
  const pagination = response.pagination && typeof response.pagination === 'object'
    ? response.pagination
    : {}

  return {
    items,
    pagination: {
      page: Number(pagination.page) || 1,
      pageSize: Number(pagination.pageSize) || 20,
      total: Number(pagination.total) || 0,
      totalPages: Number(pagination.totalPages) || 0,
    },
  }
}
