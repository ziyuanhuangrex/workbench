/**
 * ------------------------------------------------------------------
 * File Name   : products.js
 * Module      : 数据层
 * Description : 将旧版产品树转换为标准化产品和产品分组。
 * Responsibilities :
 *   - 将历史产品大类映射到 IPS id。
 *   - 导出可搜索、可筛选的扁平产品记录。
 *   - 导出用于构建产品树的产品分组记录。
 *
 * Dependencies :
 *   - cloudProducts
 *
 * Future :
 *   - 后续可替换为带负责人、状态和权限字段的产品主数据。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { productCategories as legacyProductCategories } from '../cloudProducts.js'

const ipsByLegacyCategory = {
  cloud: 'iaas',
  'ai-engine': 'paas',
  'smart-app': 'saas',
  industry: 'saas',
  backup: 'iaas',
}

export const products = legacyProductCategories.flatMap((category) =>
  category.children.flatMap((group) =>
    group.products.map((product) => ({
      ...product,
      ipsId: ipsByLegacyCategory[category.id],
      categoryName: group.name,
      groupId: group.id,
      groupName: group.name,
      legacyCategoryId: category.id,
      legacyCategoryName: category.name,
    })),
  ),
)

export const productGroups = legacyProductCategories.flatMap((category) =>
  category.children.map((group) => ({
    id: group.id,
    name: group.name,
    ipsId: ipsByLegacyCategory[category.id],
    legacyCategoryId: category.id,
    legacyCategoryName: category.name,
  })),
)
