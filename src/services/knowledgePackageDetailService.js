/**
 * ------------------------------------------------------------------
 * File Name   : knowledgePackageDetailService.js
 * Module      : Service Layer
 * Description : 统一 localStorage 与 API 模式的知识包详情读取入口。
 * Responsibilities :
 *   - 根据 appConfig.dataSource 选择详情数据来源。
 *   - 调用 API Repository 或本地 KnowledgePackage Service。
 *   - 输出稳定的前端知识包详情模型。
 *
 * Dependencies :
 *   - appConfig
 *   - knowledgePackageDetailMapper
 *   - apiKnowledgePackageRepository
 *   - knowledgePackageService
 *
 * Future :
 *   - 未来可扩展详情缓存、权限提示和审计埋点。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { ApiRequestError } from '../api/apiErrors.js'
import { appConfig } from '../config/appConfig.js'
import { mapKnowledgePackageDetail } from '../mappers/knowledgePackageDetailMapper.js'
import { apiKnowledgePackageRepository } from '../repositories/api/apiKnowledgePackageRepository.js'
import { knowledgePackageService } from './knowledgePackageService.js'

export function createKnowledgePackageDetailService({
  config = appConfig,
  apiRepository = apiKnowledgePackageRepository,
  localService = knowledgePackageService,
} = {}) {
  return {
    isApiMode() {
      return config.dataSource === 'api'
    },

    async getKnowledgePackageDetail(id) {
      const normalizedId = String(id ?? '').trim()

      if (!normalizedId) {
        throw new ApiRequestError('Knowledge package id is required', {
          code: 'INVALID_KNOWLEDGE_PACKAGE_ID',
        })
      }

      if (config.dataSource === 'api') {
        const detail = await apiRepository.getKnowledgePackageDetail(normalizedId)
        return mapKnowledgePackageDetail(detail)
      }

      const detail = localService.getKnowledgePackageById(normalizedId)

      if (!detail) {
        throw new ApiRequestError('Knowledge package not found', {
          status: 404,
          code: 'NOT_FOUND',
        })
      }

      return mapKnowledgePackageDetail(detail)
    },
  }
}

export const knowledgePackageDetailService = createKnowledgePackageDetailService()
