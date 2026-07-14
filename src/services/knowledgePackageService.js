/**
 * ------------------------------------------------------------------
 * File Name   : knowledgePackageService.js
 * Module      : Service Layer
 * Description : 提供知识包查询、维护和包内文件操作能力。
 * Responsibilities :
 *   - 执行业务校验、重复判断和默认值补齐。
 *   - 调用 KnowledgePackage Repository 完成数据访问。
 *   - 为页面补充场景、产品、IPS 和工作流展示字段。
 *
 * Dependencies :
 *   - repositoryFactory
 *   - productService
 *   - knowledgePackageQuery
 *   - data dictionaries
 *
 * Future :
 *   - 未来可将查询下推到 API 或搜索服务。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { documentTypes } from '../data/documentTypes.js'
import { ipsList } from '../data/ips.js'
import { scenes } from '../data/scenes.js'
import { workflowStages } from '../data/workflowStages.js'
import { workflowTasks } from '../data/workflowTasks.js'
import { getKnowledgePackageRepository } from '../repositories/repositoryFactory.js'
import { productService } from './productService.js'
import { queryKnowledgePackages } from './knowledgePackageQuery.js'

const knowledgePackageRepository = getKnowledgePackageRepository()

function getDictionaries() {
  return {
    scenes,
    ipsList,
    products: productService.getProducts(),
    documentTypes,
    workflowStages,
    workflowTasks,
  }
}

export function enrichKnowledgePackage(item) {
  const products = productService.getProducts()
  const product = products.find((entry) => entry.id === item.productId)
  const scene = scenes.find((entry) => entry.id === item.sceneId)
  const documentType = documentTypes.find((entry) => entry.id === item.documentTypeId)
  const workflowStageId = item.workflowStageId ?? item.documentTypeId ?? ''
  const workflowTaskId = item.workflowTaskId ?? ''
  const workflowStage = workflowStages.find((entry) => entry.id === workflowStageId)
  const workflowTask = workflowTasks.find((entry) => entry.id === workflowTaskId)
  const ips = ipsList.find((entry) => entry.id === product?.ipsId)

  return {
    ...item,
    workflowStageId,
    workflowTaskId,
    product,
    scene,
    documentType,
    workflowStage,
    workflowTask,
    ips,
    productName: product?.name ?? '未知产品',
    productGroupName: product?.groupName ?? '未分组',
    sceneName: scene?.name ?? '未知场景',
    documentTypeName: documentType?.name ?? '全部',
    workflowStageName: workflowStage?.name ?? documentType?.name ?? '全部',
    workflowTaskName: workflowTask?.name ?? '全部',
    ipsName: ips?.name ?? '未知 IPS',
    documents: item.documents ?? [],
    files: item.files ?? item.documents ?? [],
    fileCount: (item.documents ?? []).length,
  }
}

function hasDuplicatePackage(candidate, ignoreId = '') {
  const name = String(candidate?.name ?? '').trim()
  if (!name) return false

  return knowledgePackageRepository.getAll().some((pack) =>
    pack.id !== ignoreId &&
    pack.name === name &&
    pack.sceneId === (candidate.sceneId ?? '') &&
    pack.productId === (candidate.productId ?? '') &&
    (pack.workflowStageId ?? '') === (candidate.workflowStageId ?? candidate.documentTypeId ?? '') &&
    (pack.workflowTaskId ?? '') === (candidate.workflowTaskId ?? ''),
  )
}

export const knowledgePackageService = {
  getKnowledgePackages(filters = {}) {
    return queryKnowledgePackages(
      knowledgePackageRepository.getAll(),
      filters,
      getDictionaries(),
    ).map(enrichKnowledgePackage)
  },

  getKnowledgePackageById(id) {
    const item = knowledgePackageRepository.getById(id)
    return item ? enrichKnowledgePackage(item) : null
  },

  createKnowledgePackage(payload) {
    const name = String(payload?.name ?? '').trim()
    if (!name) {
      return { success: false, error: '知识包名称不能为空', code: 'INVALID_PACKAGE', data: null }
    }
    if (!payload?.productId) {
      return { success: false, error: '请先选择产品，或新增产品后再保存知识包。', code: 'INVALID_PACKAGE', data: null }
    }
    if (hasDuplicatePackage(payload)) {
      return { success: false, error: '相同层级下已存在同名知识包', code: 'DUPLICATE_PACKAGE', data: null }
    }

    return knowledgePackageRepository.create({
      ...payload,
      name,
      status: payload.status ?? 'active',
      updatedAt: new Date().toISOString(),
    })
  },

  updateKnowledgePackage(id, payload) {
    if (hasDuplicatePackage(payload, id)) {
      return { success: false, error: '相同层级下已存在同名知识包', code: 'DUPLICATE_PACKAGE', data: null }
    }

    return knowledgePackageRepository.update(id, {
      ...payload,
      status: payload.status ?? 'active',
      updatedAt: new Date().toISOString(),
    })
  },

  deleteKnowledgePackage(id) {
    return knowledgePackageRepository.delete(id)
  },

  addFilesToKnowledgePackage(packId, files) {
    return knowledgePackageRepository.addFiles(packId, files)
  },

  addFileToKnowledgePackage(packId, file) {
    return knowledgePackageRepository.addFileToKnowledgePackage(packId, file)
  },

  updateKnowledgeFile(packId, fileId, updates) {
    return knowledgePackageRepository.updateFile(packId, fileId, updates)
  },

  deleteKnowledgeFile(packId, fileId) {
    return knowledgePackageRepository.removeFileFromKnowledgePackage(packId, fileId)
  },

  removeFileFromKnowledgePackage(packId, fileId) {
    return knowledgePackageRepository.removeFileFromKnowledgePackage(packId, fileId)
  },

  reorderPackageFiles(packId, fileIds) {
    return knowledgePackageRepository.reorderPackageFiles(packId, fileIds)
  },

  resetKnowledgePackages() {
    return knowledgePackageRepository.reset()
  },

  subscribeKnowledgePackages(listener) {
    return knowledgePackageRepository.subscribe(listener)
  },
}
