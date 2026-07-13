/**
 * ------------------------------------------------------------------
 * File Name   : productMapper.js
 * Module      : Mapper Layer
 * Description : 标准化产品主数据和产品分组数据。
 * Responsibilities :
 *   - 兼容 productName/name、categoryName/groupName 等字段。
 *   - 补齐 tags、owner、status 等默认值。
 *   - 为本地产品维护提供稳定 ID 和分组结构。
 *
 * Dependencies :
 *   - fileMapper
 *
 * Future :
 *   - 未来可映射公司统一产品主数据接口字段。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { createId, normalizeTags } from './fileMapper.js'

function slugify(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function normalizeProduct(rawProduct = {}) {
  const productName = String(rawProduct.productName ?? rawProduct.name ?? '').trim()
  const categoryName = rawProduct.categoryName || rawProduct.groupName || '未分组'
  const ipsId = rawProduct.ipsId ?? ''

  return {
    ...rawProduct,
    id: rawProduct.id ?? slugify(productName) ?? createId('product'),
    name: productName || '未命名产品',
    ipsId,
    categoryName,
    groupName: categoryName,
    groupId: rawProduct.groupId ?? slugify(`${ipsId}-${categoryName}`) ?? createId('group'),
    description: rawProduct.description ?? '',
    tags: normalizeTags(rawProduct.tags),
    owner: rawProduct.owner ?? '',
    status: rawProduct.status ?? 'active',
    legacyCategoryName: rawProduct.legacyCategoryName ?? categoryName,
  }
}

export function normalizeProducts(rawProducts) {
  return Array.isArray(rawProducts) ? rawProducts.map(normalizeProduct) : []
}

export function normalizeProductGroup(rawGroup = {}) {
  return {
    ...rawGroup,
    id: rawGroup.id ?? slugify(`${rawGroup.ipsId}-${rawGroup.name}`) ?? createId('group'),
    name: rawGroup.name ?? rawGroup.categoryName ?? '未分组',
    ipsId: rawGroup.ipsId ?? '',
    legacyCategoryId: rawGroup.legacyCategoryId ?? '',
    legacyCategoryName: rawGroup.legacyCategoryName ?? rawGroup.name ?? '未分组',
  }
}

export function normalizeProductGroups(rawGroups) {
  return Array.isArray(rawGroups) ? rawGroups.map(normalizeProductGroup) : []
}

export function createProductGroupFromProduct(product) {
  return normalizeProductGroup({
    id: product.groupId,
    name: product.groupName,
    ipsId: product.ipsId,
    legacyCategoryName: product.legacyCategoryName,
  })
}
