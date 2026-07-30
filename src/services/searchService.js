/**
 * ------------------------------------------------------------------
 * File Name   : searchService.js
 * Module      : Service Layer
 * Description : 在 localStorage 与 API 模式间统一知识包检索入口。
 * Responsibilities :
 *   - 标准化前端筛选条件并映射到 Search API 参数。
 *   - localStorage 模式复用本地知识包查询能力。
 *   - API 模式调用真实后端 Search API 并转换为页面模型。
 *
 * Dependencies :
 *   - appConfig
 *   - knowledgePackageService
 *   - searchApiRepository
 *   - searchResultMapper
 *
 * Future :
 *   - 未来可扩展高级排序、服务端推荐和检索埋点。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { appConfig } from '../config/appConfig.js'
import { mapSearchResponse } from '../mappers/searchResultMapper.js'
import { searchApiRepository } from '../repositories/api/searchApiRepository.js'
import { knowledgePackageService } from './knowledgePackageService.js'

const DEFAULT_PAGE = 1
const DEFAULT_PAGE_SIZE = 20

function normalizeNumber(value, fallback) {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : fallback
}

function normalizeKeyword(value) {
  const keyword = String(value ?? '').trim()
  return keyword || undefined
}

function normalizeMaterialTypeId(value) {
  const normalized = String(value ?? '').trim()
  if (!normalized) return undefined
  return normalized.includes(':') ? normalized.split(':').pop() : normalized
}

export function normalizeSearchQuery(filters = {}, options = {}) {
  const page = normalizeNumber(options.page, DEFAULT_PAGE)
  const pageSize = normalizeNumber(options.pageSize, DEFAULT_PAGE_SIZE)

  return {
    page,
    pageSize,
    keyword: normalizeKeyword(filters.query ?? filters.keyword),
    businessSceneId: filters.sceneId,
    businessStageId: filters.workflowStageId ?? filters.businessStageId,
    productId: filters.productId,
    materialTypeId: normalizeMaterialTypeId(filters.materialTypeId ?? filters.workflowTaskId),
    packageStatus: filters.packageStatus,
    packageIsEnabled: filters.packageIsEnabled,
    fileStatus: filters.fileStatus,
    fileIsEnabled: filters.fileIsEnabled,
    hasFiles: filters.hasFiles,
    sortBy: options.sortBy ?? filters.sortBy ?? 'updatedAt',
    sortOrder: options.sortOrder ?? filters.sortOrder ?? 'desc',
  }
}

function paginateLocalItems(items, page, pageSize) {
  const total = items.length
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize)
  const start = (page - 1) * pageSize

  return {
    items: items.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
    },
  }
}

export function createSearchService({
  config = appConfig,
  apiRepository = searchApiRepository,
  localService = knowledgePackageService,
} = {}) {
  return {
    isApiMode() {
      return config.dataSource === 'api'
    },

    async searchKnowledgePackages(filters = {}, options = {}) {
      const query = normalizeSearchQuery(filters, options)

      if (config.dataSource === 'api') {
        const response = await apiRepository.searchKnowledgePackages(query)
        return mapSearchResponse(response)
      }

      const localItems = localService.getKnowledgePackages(filters)
      return paginateLocalItems(localItems, query.page, query.pageSize)
    },
  }
}

export const searchService = createSearchService()
