/**
 * ------------------------------------------------------------------
 * File Name   : knowledgePackageDetailMapper.js
 * Module      : Mapper Layer
 * Description : 将知识包详情 API 或本地知识包转换为稳定详情模型。
 * Responsibilities :
 *   - 统一知识包基础信息、维度摘要和包内文件结构。
 *   - 兼容 currentVersion 为空和本地 documents 结构。
 *   - 过滤 storageKey、storageType 和历史版本等安全敏感字段。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可扩展详情页更多只读展示字段和权限提示。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

function normalizeDate(value) {
  if (!value) return ''
  return typeof value === 'string' ? value : String(value)
}

function normalizeSize(value) {
  if (value === undefined || value === null || value === '') return ''
  return String(value)
}

function mapSummary(value) {
  if (!value || typeof value !== 'object') return null

  return {
    id: value.id ?? '',
    code: value.code ?? '',
    name: value.name ?? '',
  }
}

function mapProductSummary(value) {
  if (!value || typeof value !== 'object') return null

  return {
    ...mapSummary(value),
    category: value.category ?? value.groupName ?? '',
  }
}

function mapFileAsset(value) {
  if (!value || typeof value !== 'object') return null

  return {
    id: value.id ?? '',
    name: value.name ?? value.title ?? '',
    originalFilename: value.originalFilename ?? value.fileName ?? value.name ?? '',
    extension: value.extension ?? value.format ?? value.type ?? '',
    mimeType: value.mimeType ?? '',
    size: normalizeSize(value.size ?? value.fileSize),
    status: value.status ?? '',
    isEnabled: value.isEnabled === undefined ? true : Boolean(value.isEnabled),
    description: value.description ?? null,
    owner: value.owner ?? '',
    updatedAt: normalizeDate(value.updatedAt),
  }
}

function mapCurrentVersion(value) {
  if (!value || typeof value !== 'object') return null

  return {
    id: value.id ?? '',
    versionNumber: value.versionNumber ?? value.versionNo ?? null,
    originalFilename: value.originalFilename ?? value.fileName ?? '',
    extension: value.extension ?? value.format ?? value.type ?? '',
    mimeType: value.mimeType ?? '',
    size: normalizeSize(value.size ?? value.fileSize),
    checksum: value.checksum ?? value.fileHash ?? null,
    changeLog: value.changeLog ?? null,
    createdBy: value.createdBy ?? value.uploadedBy ?? '',
    createdAt: normalizeDate(value.createdAt),
  }
}

function mapDetailFile(file = {}) {
  const fileAsset = mapFileAsset(file.fileAsset ?? file)
  const currentVersion = mapCurrentVersion(file.currentVersion)
  const searchTitle = file.displayName ?? ''
  const currentFileName = currentVersion?.originalFilename
    || fileAsset?.originalFilename
    || file.originalFilename
    || file.name
    || file.title
    || searchTitle
    || '未命名文件'
  const assetDisplayTitle = fileAsset?.name ?? ''
  const displayName = searchTitle || currentFileName

  return {
    id: file.packageFileId ?? file.id ?? fileAsset?.id ?? displayName,
    packageFileId: file.packageFileId ?? file.id ?? '',
    fileAssetId: file.fileAssetId ?? fileAsset?.id ?? '',
    fileVersionId: currentVersion?.id ?? file.fileVersionId ?? '',
    versionNumber: currentVersion?.versionNumber ?? file.versionNumber ?? null,
    version: file.version ?? null,
    displayName,
    searchTitle,
    currentFileName,
    actualFileName: currentFileName,
    assetDisplayTitle,
    initialUploadFileName: fileAsset?.originalFilename ?? '',
    searchDescription: file.note ?? '',
    name: currentFileName,
    title: currentFileName,
    sortOrder: file.sortOrder ?? 0,
    isRequired: Boolean(file.isRequired),
    note: file.note ?? null,
    tags: Array.isArray(file.tags) ? [...file.tags] : [],
    hasSearchMetadata: Boolean(file.displayName || file.note || file.tags?.length),
    description: file.note ?? '',
    createdAt: normalizeDate(file.createdAt),
    fileAsset,
    currentVersion,
    format: currentVersion?.extension || fileAsset?.extension || file.format || file.type || 'file',
    type: currentVersion?.extension || fileAsset?.extension || file.format || file.type || 'file',
    originalFilename: currentVersion?.originalFilename || fileAsset?.originalFilename || file.originalFilename || '',
    mimeType: currentVersion?.mimeType || fileAsset?.mimeType || file.mimeType || '',
    size: currentVersion?.size ?? fileAsset?.size ?? file.size ?? '',
    fileSize: currentVersion?.size ?? fileAsset?.size ?? file.fileSize ?? '',
    owner: fileAsset?.owner || file.owner || '',
    updatedAt: currentVersion?.createdAt || fileAsset?.updatedAt || normalizeDate(file.updatedAt),
    status: fileAsset?.status || file.status || '',
    storageStatus: currentVersion ? 'available' : 'metadata-only',
    url: file.url ?? '',
  }
}

export function mapKnowledgePackageDetail(item = {}) {
  const businessScene = mapSummary(item.businessScene ?? item.scene)
  const businessStage = mapSummary(item.businessStage ?? item.workflowStage)
  const product = mapProductSummary(item.product)
  const materialType = mapSummary(item.materialType ?? item.workflowTask ?? item.documentType)
  const workflowTaskId = businessStage?.id && materialType?.id
    ? `${businessStage.id}:${materialType.id}`
    : materialType?.id ?? item.workflowTaskId ?? ''
  const rawFiles = Array.isArray(item.files)
    ? item.files
    : Array.isArray(item.documents)
      ? item.documents
      : []
  const files = rawFiles
    .map(mapDetailFile)
    .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))

  return {
    id: item.id ?? '',
    code: item.code ?? '',
    name: item.name ?? '未命名知识包',
    description: item.description ?? '',
    owner: item.owner ?? '',
    status: item.status ?? '',
    sortOrder: item.sortOrder ?? 0,
    isEnabled: item.isEnabled === undefined ? true : Boolean(item.isEnabled),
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
    sceneId: businessScene?.id ?? item.sceneId ?? '',
    workflowStageId: businessStage?.id ?? item.workflowStageId ?? item.documentTypeId ?? '',
    workflowTaskId,
    productId: product?.id ?? item.productId ?? '',
    sceneName: businessScene?.name ?? item.sceneName ?? '未知场景',
    workflowStageName: businessStage?.name ?? item.workflowStageName ?? '未知阶段',
    workflowTaskName: materialType?.name ?? item.workflowTaskName ?? '全部',
    productName: product?.name ?? item.productName ?? '未知产品',
    productGroupName: product?.category ?? item.productGroupName ?? '',
    ipsName: item.ipsName ?? '',
    tags: Array.isArray(item.tags) ? [...item.tags] : [],
  }
}
