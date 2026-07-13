/**
 * ------------------------------------------------------------------
 * File Name   : localProductRepository.js
 * Module      : Repository Layer
 * Description : 基于 localStorage 实现产品仓储。
 * Responsibilities :
 *   - 读取默认产品和产品分组数据。
 *   - 持久化资料维护页新增或编辑的产品。
 *   - 保持产品列表和产品树构建所需字段兼容。
 *
 * Dependencies :
 *   - products
 *   - localStorageClient
 *   - productMapper
 *
 * Future :
 *   - 未来可替换为公司产品主数据 API。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { productGroups as seedProductGroups, products as seedProducts } from '../../data/products.js'
import { REPOSITORY_ERROR_CODES, repositoryFailure, repositorySuccess } from '../../errors/repositoryError.js'
import {
  createProductGroupFromProduct,
  normalizeProduct,
  normalizeProductGroups,
  normalizeProducts,
} from '../../mappers/productMapper.js'
import { localStorageClient } from '../../storage/localStorageClient.js'
import { STORAGE_KEYS } from '../../storage/storageKeys.js'

function readProducts() {
  if (!localStorageClient.has(STORAGE_KEYS.PRODUCTS)) {
    const seeded = normalizeProducts(seedProducts)
    localStorageClient.setJson(STORAGE_KEYS.PRODUCTS, seeded)
    return seeded
  }

  return normalizeProducts(localStorageClient.getJson(STORAGE_KEYS.PRODUCTS, normalizeProducts(seedProducts)))
}

function writeProducts(products) {
  return localStorageClient.setJson(STORAGE_KEYS.PRODUCTS, normalizeProducts(products))
}

export const localProductRepository = {
  getAll() {
    return readProducts()
  },

  getById(id) {
    return readProducts().find((product) => product.id === id) ?? null
  },

  getGroups() {
    const products = readProducts()
    const dynamicGroups = products.map(createProductGroupFromProduct)
    const groupMap = new Map([...normalizeProductGroups(seedProductGroups), ...dynamicGroups].map((group) => [group.id, group]))
    return Array.from(groupMap.values())
  },

  create(payload) {
    const products = readProducts()
    const normalized = normalizeProduct(payload)
    const baseId = normalized.id
    const id = products.some((product) => product.id === baseId)
      ? `${baseId}-${Date.now()}`
      : baseId
    const product = normalizeProduct({ ...normalized, id })

    return writeProducts([product, ...products])
      ? repositorySuccess(product)
      : repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '产品写入失败')
  },

  update(id, updates) {
    let updatedProduct = null
    const products = readProducts()
    const nextProducts = products.map((product) => {
      if (product.id !== id) return product
      updatedProduct = normalizeProduct({ ...product, ...updates, id })
      return updatedProduct
    })

    if (!updatedProduct) return repositoryFailure(REPOSITORY_ERROR_CODES.PRODUCT_NOT_FOUND, '未找到产品')
    return writeProducts(nextProducts)
      ? repositorySuccess(updatedProduct)
      : repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '产品写入失败')
  },

  delete(id) {
    const products = readProducts()
    if (!products.some((product) => product.id === id)) {
      return repositoryFailure(REPOSITORY_ERROR_CODES.PRODUCT_NOT_FOUND, '未找到产品', { id })
    }

    return writeProducts(products.filter((product) => product.id !== id))
      ? repositorySuccess({ id })
      : repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '产品删除失败', { id })
  },
}
