/**
 * ------------------------------------------------------------------
 * File Name   : searchApiRepository.js
 * Module      : Repository Layer
 * Description : 调用后端 Search API 获取知识包检索结果。
 * Responsibilities :
 *   - 将标准检索参数转换为 URLSearchParams。
 *   - 通过统一 apiClient 调用真实后端 Search API。
 *   - 保留后端分页结构，不处理 React 状态。
 *
 * Dependencies :
 *   - apiClient
 *
 * Future :
 *   - 未来可扩展高级搜索和排序字段白名单。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { apiClient } from '../../services/apiClient.js'

const SEARCH_PATH = '/search/knowledge-packages'

function appendParam(params, key, value) {
  if (value === undefined || value === null) return
  const normalized = typeof value === 'string' ? value.trim() : value
  if (normalized === '') return
  params.set(key, String(normalized))
}

export function buildSearchQueryString(query = {}) {
  const params = new URLSearchParams()

  appendParam(params, 'page', query.page)
  appendParam(params, 'pageSize', query.pageSize)
  appendParam(params, 'keyword', query.keyword)
  appendParam(params, 'businessSceneId', query.businessSceneId)
  appendParam(params, 'businessStageId', query.businessStageId)
  appendParam(params, 'productId', query.productId)
  appendParam(params, 'materialTypeId', query.materialTypeId)
  appendParam(params, 'packageStatus', query.packageStatus)
  appendParam(params, 'packageIsEnabled', query.packageIsEnabled)
  appendParam(params, 'fileStatus', query.fileStatus)
  appendParam(params, 'fileIsEnabled', query.fileIsEnabled)
  appendParam(params, 'hasFiles', query.hasFiles)
  appendParam(params, 'sortBy', query.sortBy)
  appendParam(params, 'sortOrder', query.sortOrder)

  return params.toString()
}

export function createSearchApiRepository(client = apiClient) {
  return {
    async searchKnowledgePackages(query = {}) {
      const queryString = buildSearchQueryString(query)
      const path = queryString ? `${SEARCH_PATH}?${queryString}` : SEARCH_PATH
      return client.get(path)
    },
  }
}

export const searchApiRepository = createSearchApiRepository()
