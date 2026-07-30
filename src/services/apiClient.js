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
import {
  ApiForbiddenError,
  ApiNetworkError,
  ApiRequestError,
  ApiUnauthorizedError,
} from '../api/apiErrors.js'
import { scenes } from '../data/scenes.js'
import { ipsList } from '../data/ips.js'
import { products, productGroups } from '../data/products.js'
import { documentTypes } from '../data/documentTypes.js'
import { workflowStages } from '../data/workflowStages.js'
import { workflowTasks } from '../data/workflowTasks.js'
import { documents } from '../data/documents.js'
import { createId } from '../mappers/fileMapper.js'
import { getDevelopmentAuthHeaders } from '../auth/developmentIdentityProvider.js'
import { notifySessionExpired } from '../auth/sessionExpiry.js'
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

export function createRequestClient({
  baseUrl = appConfig.apiBaseUrl,
  authHeadersProvider = getDevelopmentAuthHeaders,
  fetchImpl = globalThis.fetch,
  sessionExpiredHandler = notifySessionExpired,
} = {}) {
  async function request(path, options = {}) {
    const method = options.method ?? 'GET'
    const headers = {
      Accept: 'application/json',
      ...authHeadersProvider(),
      ...(options.headers ?? {}),
    }

    const init = {
      method,
      headers,
    }

    if (options.body !== undefined) {
      if (isFormDataBody(options.body)) {
        init.body = options.body
      } else {
        headers['Content-Type'] = 'application/json'
        init.body = JSON.stringify(options.body)
      }
    }

    let response
    try {
      response = await fetchImpl(buildUrl(path, baseUrl), init)
    } catch (error) {
      throw new ApiNetworkError(undefined, {
        details: error instanceof Error ? error.message : undefined,
      })
    }

    const payload = await parsePayload(response)
    const requestId = readRequestId(response, payload)

    if (!response.ok) {
      const apiError = toApiError(response, payload, requestId)
      if (apiError instanceof ApiUnauthorizedError) sessionExpiredHandler()
      throw apiError
    }

    if (payload && typeof payload === 'object' && 'data' in payload) {
      return payload.data
    }

    return payload
  }

  async function requestBlob(path, options = {}) {
    const method = options.method ?? 'GET'
    const headers = {
      Accept: options.accept ?? '*/*',
      ...authHeadersProvider(),
      ...(options.headers ?? {}),
    }

    let response
    try {
      response = await fetchImpl(buildUrl(path, baseUrl), {
        method,
        headers,
      })
    } catch (error) {
      throw new ApiNetworkError(undefined, {
        details: error instanceof Error ? error.message : undefined,
      })
    }

    const requestId = response.headers.get('x-request-id') ?? ''

    if (!response.ok) {
      const payload = await parsePayload(response)
      const apiError = toApiError(response, payload, readRequestId(response, payload) || requestId)
      if (apiError instanceof ApiUnauthorizedError) sessionExpiredHandler()
      throw apiError
    }

    return {
      blob: await response.blob(),
      filename: parseContentDispositionFilename(response.headers.get('content-disposition')),
      contentType: response.headers.get('content-type') ?? '',
      contentLength: response.headers.get('content-length') ?? '',
      requestId,
    }
  }

  return {
    request,
    requestBlob,
    get(path, options) {
      return request(path, {
        ...options,
        method: 'GET',
      })
    },
    post(path, body, options) {
      return request(path, {
        ...options,
        method: 'POST',
        body,
      })
    },
    put(path, body, options) {
      return request(path, {
        ...options,
        method: 'PUT',
        body,
      })
    },
    patch(path, body, options) {
      return request(path, {
        ...options,
        method: 'PATCH',
        body,
      })
    },
    delete(path, options) {
      return request(path, {
        ...options,
        method: 'DELETE',
      })
    },
    download(path, options) {
      return requestBlob(path, {
        ...options,
        method: 'GET',
      })
    },
  }
}

function isFormDataBody(value) {
  return typeof FormData !== 'undefined' && value instanceof FormData
}

async function request(path, options = {}) {
  return defaultRequestClient.request(path, options)
}

const defaultRequestClient = createRequestClient()

function buildUrl(path, baseUrl) {
  const normalizedPath = String(path ?? '').startsWith('/') ? String(path) : `/${path}`
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
  return `${normalizedBase}${normalizedPath}`
}

async function parsePayload(response) {
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) return null

  try {
    return await response.json()
  } catch {
    return null
  }
}

function readRequestId(response, payload) {
  return (
    response.headers.get('x-request-id') ??
    (payload && typeof payload === 'object' ? payload.requestId : '') ??
    ''
  )
}

function toApiError(response, payload, requestId) {
  const message =
    payload && typeof payload === 'object' && typeof payload.message === 'string'
      ? payload.message
      : response.statusText || '请求失败'
  const code =
    payload && typeof payload === 'object' && typeof payload.code === 'string'
      ? payload.code
      : `HTTP_${response.status}`
  const options = {
    status: response.status,
    code,
    requestId,
    details: payload && typeof payload === 'object' ? payload.details : undefined,
  }

  if (response.status === 401) {
    return new ApiUnauthorizedError(message, options)
  }

  if (response.status === 403) {
    return new ApiForbiddenError(message, options)
  }

  return new ApiRequestError(message, options)
}

function parseContentDispositionFilename(value) {
  const header = String(value ?? '')
  const encodedMatch = header.match(/filename\*=UTF-8''([^;]+)/i)

  if (encodedMatch?.[1]) {
    try {
      return decodeURIComponent(encodedMatch[1])
    } catch {
      return ''
    }
  }

  const fallbackMatch = header.match(/filename="([^"]+)"/i)
  return fallbackMatch?.[1] ?? ''
}

export const apiClient = {
  request,

  requestBlob(path, options) {
    return defaultRequestClient.requestBlob(path, options)
  },

  get(path, options) {
    return request(path, {
      ...options,
      method: 'GET',
    })
  },

  post(path, body, options) {
    return request(path, {
      ...options,
      method: 'POST',
      body,
    })
  },

  put(path, body, options) {
    return request(path, {
      ...options,
      method: 'PUT',
      body,
    })
  },

  patch(path, body, options) {
    return request(path, {
      ...options,
      method: 'PATCH',
      body,
    })
  },

  delete(path, options) {
    return request(path, {
      ...options,
      method: 'DELETE',
    })
  },

  download(path, options) {
    return defaultRequestClient.download(path, options)
  },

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
