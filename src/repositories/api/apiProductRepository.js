/**
 * ------------------------------------------------------------------
 * File Name   : apiProductRepository.js
 * Module      : Repository Layer
 * Description : 预留内网 API 产品仓储实现。
 * Responsibilities :
 *   - 提供产品仓储一致方法签名。
 *   - 在未配置 API 时返回明确错误。
 *   - 避免当前版本写死内网地址或 Token。
 *
 * Dependencies :
 *   - repositoryError
 *
 * Future :
 *   - 未来可接入公司产品主数据接口。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { REPOSITORY_ERROR_CODES, repositoryFailure, repositorySuccess } from '../../errors/repositoryError.js'
import { apiClient } from '../../services/apiClient.js'
import { mapProduct } from '../../services/maintenanceApiService.js'

export function createApiProductRepository({ client } = {}) {
  return {
  getAll() { return [] },
  getById() { return null },
  getGroups() { return [] },
  async create(payload) {
    const created = await (client ?? apiClient).post('/products', mapCreateProductPayload(payload))
    return repositorySuccess(mapProduct(created))
  },
  update() { return notConfigured() },
  delete() { return notConfigured() },
  }
}

export const apiProductRepository = createApiProductRepository()

function notConfigured() {
  return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'API repository is not configured')
}

export function mapCreateProductPayload(payload = {}) {
  const productName = String(payload.productName ?? payload.name ?? '').trim()
  const category = String(payload.categoryName ?? payload.category ?? '').trim()
  const tags = Array.isArray(payload.tags)
    ? payload.tags
    : String(payload.tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean)

  return {
    code: String(payload.code ?? `product-${Date.now()}`).trim(),
    name: productName,
    ipsId: String(payload.ipsId ?? '').trim(),
    category,
    description: String(payload.description ?? '').trim() || undefined,
    owner: String(payload.owner ?? '').trim() || undefined,
    tags,
    isEnabled: payload.status !== 'archived',
  }
}
