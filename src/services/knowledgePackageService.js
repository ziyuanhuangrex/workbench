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
import { ApiRequestError } from '../api/apiErrors.js'
import { getKnowledgePackageRepository } from '../repositories/repositoryFactory.js'
import { appConfig } from '../config/appConfig.js'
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
    workflowStageName: workflowStage?.name ?? documentType?.name ?? '未指定',
    workflowTaskName: workflowTask?.name ?? '未指定',
    ipsName: ips?.name ?? '未知 IPS',
    documents: item.documents ?? [],
    files: item.files ?? item.documents ?? [],
    fileCount: (item.documents ?? []).length,
  }
}

function hasDuplicatePackage(candidate, ignoreId = '', repository = knowledgePackageRepository) {
  const name = String(candidate?.name ?? '').trim()
  if (!name) return false

  return repository.getAll().some((pack) =>
    pack.id !== ignoreId &&
    pack.name === name &&
    pack.sceneId === (candidate.sceneId ?? '') &&
    pack.productId === (candidate.productId ?? '') &&
    (pack.workflowStageId ?? '') === (candidate.workflowStageId ?? candidate.documentTypeId ?? '') &&
    (pack.workflowTaskId ?? '') === (candidate.workflowTaskId ?? ''),
  )
}

function apiErrorToFailure(error, fallbackMessage) {
  if (error instanceof ApiRequestError) {
    return {
      success: false,
      error: error.code === 'INTERNAL_ERROR' ? fallbackMessage : (error.message || fallbackMessage),
      code: error.code,
      data: null,
    }
  }

  return {
    success: false,
    error: fallbackMessage,
    code: 'API_REQUEST_FAILED',
    data: null,
  }
}

function withApiFailureFallback(result, fallbackMessage) {
  if (result && typeof result.then === 'function') {
    return result.catch((error) => apiErrorToFailure(error, fallbackMessage))
  }

  return result
}

function executeRepositoryAction(action, fallbackMessage) {
  try {
    return withApiFailureFallback(action(), fallbackMessage)
  } catch (error) {
    return apiErrorToFailure(error, fallbackMessage)
  }
}

export function createKnowledgePackageServiceForTest({
  repository = knowledgePackageRepository,
  config = appConfig,
} = {}) {
  return createKnowledgePackageService(repository, config)
}

function createKnowledgePackageService(repository, config) {
  return {
  getKnowledgePackages(filters = {}) {
    return queryKnowledgePackages(
      repository.getAll(),
      filters,
      getDictionaries(),
    ).map(enrichKnowledgePackage)
  },

  getKnowledgePackageById(id) {
    const item = repository.getById(id)
    return item ? enrichKnowledgePackage(item) : null
  },

  createKnowledgePackage(payload) {
    const name = String(payload?.name ?? '').trim()
    const code = String(payload?.code ?? '').trim()
    if (!code) {
      return { success: false, error: '知识包 Code 不能为空', code: 'INVALID_PACKAGE_CODE', data: null }
    }
    if (!name) {
      return { success: false, error: '知识包名称不能为空', code: 'INVALID_PACKAGE', data: null }
    }
    if (!payload?.productId) {
      return { success: false, error: '请先选择产品，或新增产品后再保存知识包。', code: 'INVALID_PACKAGE', data: null }
    }
    if (config.dataSource !== 'api' && hasDuplicatePackage(payload, '', repository)) {
      return { success: false, error: '相同层级下已存在同名知识包', code: 'DUPLICATE_PACKAGE', data: null }
    }

    return executeRepositoryAction(() => repository.create({
      ...payload,
      code,
      name,
      status: payload.status ?? 'active',
      updatedAt: new Date().toISOString(),
    }), '知识包创建失败，请检查信息后重试。')
  },

  updateKnowledgePackage(id, payload) {
    if (config.dataSource !== 'api' && hasDuplicatePackage(payload, id, repository)) {
      return { success: false, error: '相同层级下已存在同名知识包', code: 'DUPLICATE_PACKAGE', data: null }
    }
    const updatePayload = { ...payload }
    delete updatePayload.code
    delete updatePayload.documents
    delete updatePayload.files

    return executeRepositoryAction(() => repository.update(id, {
      ...updatePayload,
      status: updatePayload.status ?? 'active',
      updatedAt: new Date().toISOString(),
    }), '知识包保存失败，请稍后重试。')
  },

  deleteKnowledgePackage(id, payload = {}) {
    return executeRepositoryAction(() => repository.delete(id, payload), '知识包删除失败，请稍后重试。')
  },

  addFilesToKnowledgePackage(packId, files) {
    return executeRepositoryAction(
      () => repository.addFiles(packId, files),
      '文件加入知识包失败，请稍后重试。',
    )
  },

  addFileToKnowledgePackage(packId, file) {
    return executeRepositoryAction(
      () => repository.addFileToKnowledgePackage(packId, file),
      '文件加入知识包失败，请稍后重试。',
    )
  },

  updateKnowledgeFile(packId, fileId, updates) {
    return executeRepositoryAction(
      () => repository.updateFile(packId, fileId, updates),
      '文件关系保存失败，请稍后重试。',
    )
  },

  deleteKnowledgeFile(packId, fileId, payload = {}) {
    return executeRepositoryAction(
      () => repository.removeFileFromKnowledgePackage(packId, fileId, payload),
      '文件移除失败，请稍后重试。',
    )
  },

  removeFileFromKnowledgePackage(packId, fileId, payload = {}) {
    return executeRepositoryAction(
      () => repository.removeFileFromKnowledgePackage(packId, fileId, payload),
      '文件移除失败，请稍后重试。',
    )
  },

  reorderPackageFiles(packId, filesOrIds) {
    const payload = config.dataSource === 'api'
      ? filesOrIds
      : (Array.isArray(filesOrIds) ? filesOrIds.map((item) => (typeof item === 'object' ? item.id : item)) : [])

    return executeRepositoryAction(
      () => repository.reorderPackageFiles(packId, payload),
      '文件排序保存失败，请稍后重试。',
    )
  },

  resetKnowledgePackages() {
    return repository.reset()
  },

  subscribeKnowledgePackages(listener) {
    return repository.subscribe(listener)
  },
  }
}

export const knowledgePackageService = createKnowledgePackageService(knowledgePackageRepository, appConfig)
