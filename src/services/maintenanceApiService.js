/**
 * ------------------------------------------------------------------
 * File Name   : maintenanceApiService.js
 * Module      : Service Layer
 * Description : 为资料维护 API 模式读取新增知识包所需的后端字典数据。
 * Responsibilities :
 *   - 读取场景、阶段、产品和材料类型列表。
 *   - 将后端字典映射为现有维护页可使用的表单选项。
 *   - 读取知识包列表用于 API 模式维护页刷新。
 *
 * Dependencies :
 *   - apiClient
 *   - ips
 *
 * Future :
 *   - 未来可扩展为完整资料维护 API 查询服务。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { ipsList } from '../data/ips.js'
import { apiClient } from './apiClient.js'

const PAGE_QUERY = 'page=1&pageSize=100&sortBy=sortOrder&sortOrder=asc'

export const maintenanceApiService = {
  async getProducts() {
    return (await readAllPages('/products', PAGE_QUERY)).map(mapProduct)
  },

  async getMaintenanceDictionaries() {
    const [sceneResponse, stageResponse, productResponse, materialTypeResponse] = await Promise.all([
      apiClient.get(`/business-scenes?${PAGE_QUERY}`),
      apiClient.get(`/business-stages?${PAGE_QUERY}`),
      readAllPages('/products', PAGE_QUERY),
      apiClient.get(`/material-types?${PAGE_QUERY}`),
    ])

    const scenes = readItems(sceneResponse).map(mapScene)
    const workflowStages = readItems(stageResponse).map(mapWorkflowStage)
    const materialTypes = readItems(materialTypeResponse)
    const workflowTasks = workflowStages.flatMap((stage) =>
      materialTypes.map((materialType) => mapWorkflowTask(stage, materialType)),
    )
    const products = productResponse.map(mapProduct)

    return {
      scenes,
      workflowStages,
      workflowTasks,
      products,
      ipsItems: ipsList,
      productCategories: ipsList,
    }
  },

  async getKnowledgePackages({ scenes = [], products = [], workflowStages = [], workflowTasks = [] } = {}) {
    const response = await apiClient.get(`/knowledge-packages?${PAGE_QUERY}`)
    const items = readItems(response)
    return items.map((item) => mapKnowledgePackageListItem(item, { scenes, products, workflowStages, workflowTasks }))
  },
}

function readItems(response) {
  if (Array.isArray(response)) return response
  return Array.isArray(response?.items) ? response.items : []
}

export async function readAllPages(path, query, get = apiClient.get) {
  const firstResponse = await get(`${path}?${query}`)
  const firstItems = readItems(firstResponse)
  const totalPages = Number(firstResponse?.pagination?.totalPages ?? 1)
  if (totalPages <= 1) return firstItems

  const pageSize = Number(firstResponse?.pagination?.pageSize ?? 100)
  const remaining = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) => {
      const params = new URLSearchParams(query)
      params.set('page', String(index + 2))
      params.set('pageSize', String(pageSize))
      return get(`${path}?${params.toString()}`)
    }),
  )
  return [firstItems, ...remaining.map(readItems)].flat()
}

function mapScene(item) {
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    description: item.description ?? '',
  }
}

function mapWorkflowStage(item) {
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    description: item.description ?? '',
  }
}

function mapWorkflowTask(stage, materialType) {
  return {
    id: `${stage.id}:${materialType.id}`,
    materialTypeId: materialType.id,
    workflowStageId: stage.id,
    code: materialType.code,
    name: materialType.name,
    description: materialType.description ?? '',
  }
}

function mapProduct(item) {
  const ipsId = item.ipsId ?? inferIpsId(item.category)
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    description: item.description ?? '',
    ipsId,
    groupId: item.category,
    groupName: item.category,
    categoryName: item.category,
    owner: item.owner ?? '',
    tags: Array.isArray(item.tags) ? item.tags : [],
    status: item.isEnabled ? 'active' : 'archived',
    isEnabled: item.isEnabled !== false,
    deletedAt: item.deletedAt ?? null,
  }
}

export { mapProduct }

function inferIpsId(category = '') {
  if (category.includes('云') || category.toLowerCase().includes('iaas')) return 'iaas'
  if (category.includes('AI') || category.includes('大模型') || category.toLowerCase().includes('paas')) return 'paas'
  return 'saas'
}

function mapKnowledgePackageListItem(item, dictionaries) {
  const scene = dictionaries.scenes.find((entry) => entry.id === item.businessSceneId)
  const product = dictionaries.products.find((entry) => entry.id === item.productId)
  const workflowStage = dictionaries.workflowStages.find((entry) => entry.id === item.businessStageId)
  const workflowTask = dictionaries.workflowTasks.find((entry) => entry.materialTypeId === item.materialTypeId)

  return {
    ...item,
    sceneId: item.businessSceneId ?? '',
    productId: item.productId ?? '',
    workflowStageId: item.businessStageId ?? '',
    workflowTaskId: workflowTask?.id ?? item.materialTypeId ?? '',
    documentTypeId: item.businessStageId ?? '',
    scene,
    product,
    workflowStage,
    workflowTask,
    sceneName: scene?.name ?? '未知场景',
    productName: product?.name ?? '未知产品',
    productGroupName: product?.groupName ?? '',
    workflowStageName: workflowStage?.name ?? '未指定',
    workflowTaskName: workflowTask?.name ?? '未指定',
    owner: item.owner ?? '',
    status: String(item.status ?? '').toLowerCase(),
    documents: [],
    files: [],
    fileCount: 0,
  }
}
