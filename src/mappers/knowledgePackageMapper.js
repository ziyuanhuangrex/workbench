/**
 * ------------------------------------------------------------------
 * File Name   : knowledgePackageMapper.js
 * Module      : Mapper Layer
 * Description : 标准化知识包数据并兼容历史字段。
 * Responsibilities :
 *   - 兼容 documents/files 和 workflow/documentType 字段。
 *   - 补齐字符串、数组、日期和状态默认值。
 *   - 保留旧字段以避免破坏现有页面。
 *
 * Dependencies :
 *   - fileMapper
 *
 * Future :
 *   - 未来可增加服务端 DTO 与前端 ViewModel 的双向映射。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { createId, normalizeFiles, normalizeTags, nowIso } from './fileMapper.js'

export function normalizeKnowledgePackage(rawPackage = {}) {
  const timestamp = nowIso()
  const id = rawPackage.id ?? createId('pack')
  const documents = normalizeFiles(rawPackage.documents ?? rawPackage.files, id)
  const scene = rawPackage.scene ?? rawPackage.sceneName ?? rawPackage.sceneId ?? ''
  const stage =
    rawPackage.stage ??
    rawPackage.workflowStageName ??
    rawPackage.documentTypeName ??
    rawPackage.workflowStageId ??
    rawPackage.documentTypeId ??
    ''
  const product = rawPackage.product ?? rawPackage.productName ?? rawPackage.productId ?? ''
  const materialType = rawPackage.materialType ?? rawPackage.workflowTaskName ?? rawPackage.workflowTaskId ?? ''
  const inferredStatus = documents.some((file) => file.status === 'active')
    ? 'active'
    : documents[0]?.status ?? 'active'

  return {
    ...rawPackage,
    id,
    name: rawPackage.name ?? '未命名知识包',
    description: rawPackage.description ?? '',
    scene,
    stage,
    productDimension: rawPackage.productDimension ?? rawPackage.ipsName ?? '',
    product,
    materialType,
    sceneId: rawPackage.sceneId ?? '',
    productId: rawPackage.productId ?? '',
    documentTypeId: rawPackage.documentTypeId ?? rawPackage.workflowStageId ?? '',
    workflowStageId: rawPackage.workflowStageId ?? rawPackage.documentTypeId ?? '',
    workflowTaskId: rawPackage.workflowTaskId ?? '',
    tags: normalizeTags(rawPackage.tags),
    owner: rawPackage.owner ?? '',
    status: rawPackage.status ?? inferredStatus,
    createdAt: rawPackage.createdAt ?? timestamp,
    updatedAt: rawPackage.updatedAt ?? timestamp,
    documents,
    files: documents,
  }
}

export function normalizeKnowledgePackages(rawPackages) {
  return Array.isArray(rawPackages) ? rawPackages.map(normalizeKnowledgePackage) : []
}
