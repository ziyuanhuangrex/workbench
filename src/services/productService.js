/**
 * ------------------------------------------------------------------
 * File Name   : productService.js
 * Module      : Service Layer
 * Description : 提供产品主数据查询和维护能力。
 * Responsibilities :
 *   - 调用 Product Repository 读取和维护产品。
 *   - 构建产品树所需的 IPS、分组和产品层级。
 *   - 保持 documentService 兼容门面需要的返回结构。
 *
 * Dependencies :
 *   - repositoryFactory
 *   - ips
 *
 * Future :
 *   - 未来可增加产品重复校验、权限和审批规则。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { ipsList } from '../data/ips.js'
import { getProductRepository } from '../repositories/repositoryFactory.js'

const productRepository = getProductRepository()

export const productService = {
  getProducts() {
    return productRepository.getAll()
  },

  getProductById(id) {
    return productRepository.getById(id)
  },

  getProductGroups() {
    return productRepository.getGroups()
  },

  createProduct(payload) {
    if (!String(payload?.productName ?? payload?.name ?? '').trim()) {
      return { success: false, error: '产品名称不能为空', code: 'INVALID_PRODUCT', data: null }
    }
    return productRepository.create(payload)
  },

  updateProduct(id, payload) {
    return productRepository.update(id, payload)
  },

  deleteProduct(id) {
    return productRepository.delete(id)
  },

  getProductTree() {
    const groups = productRepository.getGroups()
    const products = productRepository.getAll()

    return ipsList.map((ips) => {
      const children = groups
        .filter((group) => group.ipsId === ips.id)
        .map((group) => ({
          ...group,
          products: products.filter((product) => product.groupId === group.id),
        }))
        .filter((group) => group.products.length > 0)

      return {
        ...ips,
        children,
      }
    })
  },
}
