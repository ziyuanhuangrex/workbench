/**
 * ------------------------------------------------------------------
 * File Name   : knowledgePackageQuery.js
 * Module      : Service Layer
 * Description : 封装知识包查询筛选逻辑。
 * Responsibilities :
 *   - 保持现有 scene、IPS、product、workflow 和 query 筛选规则。
 *   - 复用当前 filterKnowledgePackages 工具。
 *   - 让 Service 层不直接堆积查询细节。
 *
 * Dependencies :
 *   - filterKnowledgePackages
 *
 * Future :
 *   - 未来可迁移为后端搜索参数构造器。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { filterKnowledgePackages } from '../utils/filterKnowledgePackages.js'

export function queryKnowledgePackages(packages, filters, dictionaries) {
  return filterKnowledgePackages(packages, filters, dictionaries)
}
