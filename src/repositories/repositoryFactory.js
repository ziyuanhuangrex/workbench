/**
 * ------------------------------------------------------------------
 * File Name   : repositoryFactory.js
 * Module      : Repository Layer
 * Description : 根据配置选择当前数据源 Repository。
 * Responsibilities :
 *   - 按 appConfig.dataSource 返回 local 或 api 仓储。
 *   - 当前默认使用 LocalStorage Repository。
 *   - 为未来内网 API 数据源切换预留入口。
 *
 * Dependencies :
 *   - appConfig
 *   - local repositories
 *   - api repositories
 *
 * Future :
 *   - 未来可支持按实体独立选择数据源或灰度切换。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { appConfig } from '../config/appConfig.js'
import { apiFileRepository } from './api/apiFileRepository.js'
import { apiKnowledgePackageRepository } from './api/apiKnowledgePackageRepository.js'
import { apiProductRepository } from './api/apiProductRepository.js'
import { localFileRepository } from './local/localFileRepository.js'
import { localKnowledgePackageRepository } from './local/localKnowledgePackageRepository.js'
import { localProductRepository } from './local/localProductRepository.js'

const useApi = appConfig.dataSource === 'api'

export function getKnowledgePackageRepository() {
  return useApi ? apiKnowledgePackageRepository : localKnowledgePackageRepository
}

export function getProductRepository() {
  return useApi ? apiProductRepository : localProductRepository
}

export function getFileRepository() {
  return useApi ? apiFileRepository : localFileRepository
}
