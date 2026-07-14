/**
 * ------------------------------------------------------------------
 * File Name   : apiClient.js
 * Module      : 服务层
 * Description : 提供本地示例 API 门面，统一数据读取和变更入口。
 * Responsibilities :
 *   - 暴露场景、IPS、产品、文件和知识包等数据读取方法。
 *   - 模拟新增、编辑、删除和上传操作。
 *   - 集中预留未来替换真实后端 API 的位置。
 *
 * Dependencies :
 *   - scenes
 *   - ips
 *   - products
 *   - documentTypes
 *   - workflowStages
 *   - workflowTasks
 *   - documents
 *   - knowledgePackages
 *
 * Future :
 *   - 后续可替换为 fetch 调用公司内网 API 和文件上传服务。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { appConfig } from '../config/appConfig.js'
import { scenes } from '../data/scenes.js'
import { ipsList } from '../data/ips.js'
import { products, productGroups } from '../data/products.js'
import { documentTypes } from '../data/documentTypes.js'
import { workflowStages } from '../data/workflowStages.js'
import { workflowTasks } from '../data/workflowTasks.js'
import { documents } from '../data/documents.js'
import { createId } from '../mappers/fileMapper.js'
import { knowledgeBaseStore } from './knowledgeBaseStore.js'

function slugify(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function mockDisabledResponse(action) {
  return {
    success: false,
    error: `当前环境未启用 Mock API，无法执行${action}。当前 API 地址：${appConfig.apiBaseUrl}`,
    data: null,
  }
}

export const apiClient = {
  getScenes() {
    return scenes
  },

  getIps() {
    return ipsList
  },

  getProductGroups() {
    return productGroups
  },

  getProducts() {
    return products
  },

  createProduct(payload) {
    if (!appConfig.enableMockApi) return mockDisabledResponse('新增产品')

    const productName = String(payload.productName ?? payload.name ?? '').trim()
    const baseId = slugify(productName) || `mock-product-${Date.now()}`
    const id = products.some((product) => product.id === baseId)
      ? `${baseId}-${Date.now()}`
      : baseId
    const tags = Array.isArray(payload.tags)
      ? payload.tags
      : String(payload.tags ?? '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
    const categoryName = payload.categoryName || '未分组'
    const product = {
      id,
      name: productName || '未命名产品',
      ipsId: payload.ipsId,
      categoryName,
      groupName: categoryName,
      groupId: slugify(`${payload.ipsId}-${categoryName}`) || `mock-group-${Date.now()}`,
      description: payload.description ?? '',
      tags,
      owner: payload.owner ?? '',
      status: payload.status ?? 'active',
      legacyCategoryName: categoryName,
    }

    products.push(product)

    return {
      success: true,
      data: product,
    }
  },

  updateProduct(id, payload) {
    if (!appConfig.enableMockApi) return mockDisabledResponse('更新产品')

    const index = products.findIndex((product) => product.id === id)

    if (index < 0) {
      return {
        success: false,
        data: null,
      }
    }

    products[index] = {
      ...products[index],
      ...payload,
    }

    return {
      success: true,
      data: products[index],
    }
  },

  getDocumentTypes() {
    return documentTypes
  },

  getWorkflowStages() {
    return workflowStages
  },

  getWorkflowTasks() {
    return workflowTasks
  },

  getDocuments() {
    return documents
  },

  getKnowledgePackages() {
    return knowledgeBaseStore.getKnowledgePacks()
  },

  uploadDocument(payload) {
    if (!appConfig.enableMockApi) return mockDisabledResponse('新增知识包')

    return knowledgeBaseStore.createKnowledgePack(payload)
  },

  uploadFile(file) {
    if (!appConfig.enableMockApi) return mockDisabledResponse('上传文件')

    const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : ''
    const lastModifiedDate = file.lastModified
      ? new Date(file.lastModified).toISOString()
      : new Date().toISOString()

    return {
      success: true,
      data: {
        id: `local-file-${Date.now()}-${slugify(file.name)}`,
        fileAssetId: createId('file-asset'),
        fileVersionId: createId('file-version'),
        name: file.name,
        fileName: file.name,
        originalFilename: file.name,
        displayName: file.name,
        size: file.size,
        fileSize: file.size,
        fileSizeLabel: formatFileSize(file.size),
        fileHash: '',
        mimeType: file.type ?? '',
        extension,
        format: extension || 'file',
        fileFormat: extension,
        materialTypeId: '',
        versionNo: 1,
        uploadStatus: 'pending',
        previewStatus: 'unavailable',
        virusScanStatus: 'skipped',
        downloadPermission: 'department',
        lastModified: lastModifiedDate,
        createdAt: lastModifiedDate,
        updatedAt: lastModifiedDate.slice(0, 10),
        uploadedBy: '',
        description: '',
        fileSource: 'uploaded_file',
        url: '',
        storageProvider: 'metadata-only',
        objectKey: '',
        previewUrl: '',
        downloadUrl: '',
        storageStatus: 'metadata-only',
        status: 'active',
      },
    }
  },

  updateDocument(id, payload) {
    if (!appConfig.enableMockApi) return mockDisabledResponse('更新知识包')

    return knowledgeBaseStore.updateKnowledgePack(id, payload)
  },

  deleteDocument(id) {
    if (!appConfig.enableMockApi) return mockDisabledResponse('删除知识包')

    return knowledgeBaseStore.deleteKnowledgePack(id)
  },
}

function formatFileSize(size) {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${size} B`
}
