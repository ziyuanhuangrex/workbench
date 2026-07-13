/**
 * ------------------------------------------------------------------
 * File Name   : recommendationService.js
 * Module      : 服务层
 * Description : 基于本地关键词匹配生成类 AI 推荐结果。
 * Responsibilities :
 *   - 解析客户需求搜索关键词。
 *   - 根据标题、标签、描述和包内文件为知识包打分。
 *   - 从本地数据中推荐场景、IPS、产品和工作流维度。
 *
 * Dependencies :
 *   - documentService
 *
 * Future :
 *   - 后续可替换为真实 AI 推荐服务或大模型接口。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { documentService } from './documentService.js'

function normalize(value) {
  return String(value ?? '').trim().toLowerCase()
}

function tokenize(query) {
  const normalized = normalize(query)
  if (!normalized) return []

  return Array.from(
    new Set(
      normalized
        .split(/[\s,/，、|]+/)
        .map((token) => token.trim())
        .filter(Boolean),
    ),
  )
}

function createCounter() {
  return new Map()
}

function increaseCounter(counter, key, score) {
  if (!key) return
  counter.set(key, (counter.get(key) ?? 0) + score)
}

function getTopCounterItem(counter, sourceItems) {
  const sourceMap = new Map(sourceItems.map((item) => [item.id, item]))
  const [id, score] =
    Array.from(counter.entries()).sort((a, b) => b[1] - a[1])[0] ?? []

  if (!id) return null

  const item = sourceMap.get(id)
  if (!item) return null

  return {
    id: item.id,
    name: item.name,
    score,
  }
}

function getMatchedScore(packageItem, tokens) {
  if (tokens.length === 0) return 0

  const searchText = normalize(
    [
      packageItem.name,
      packageItem.description,
      ...(packageItem.tags ?? []),
      ...(packageItem.documents ?? []).flatMap((document) => [
        document.title,
        document.format,
        document.owner,
      ]),
    ].join(' '),
  )

  return tokens.reduce((score, token) => {
    if (!token) return score
    return searchText.includes(token) ? score + 1 : score
  }, 0)
}

function formatReason(query, recommendation, topPackage) {
  const keyword = query.trim()
  const sceneName = recommendation.scene?.name ?? '相关场景'
  const ipsName = recommendation.ips?.name ?? '相关 IPS'
  const productName = recommendation.product?.name ?? '相关产品'
  const workflowStageName = recommendation.workflowStage?.name ?? '相关工作流'
  const workflowTaskName = recommendation.workflowTask?.name
    ? ` / ${recommendation.workflowTask.name}`
    : ''
  const packageName = topPackage?.name ?? '本地知识包'

  return `关键词“${keyword}”与“${packageName}”等资料的标题、标签或描述共同出现，因此推荐 ${sceneName} + ${ipsName} + ${productName} + ${workflowStageName}${workflowTaskName}。`
}

function getRecommendations(query) {
  const tokens = tokenize(query)

  if (tokens.length === 0) {
    return {
      hasRecommendation: false,
      reason: '',
      scene: null,
      ips: null,
      product: null,
      workflowStage: null,
      workflowTask: null,
      matchedCount: 0,
    }
  }

  const scenes = documentService.getScenes()
  const ipsList = documentService.getIps()
  const products = documentService.getProducts()
  const workflowStages = documentService.getWorkflowStages()
  const workflowTasks = documentService.getWorkflowTasks()
  const packages = documentService.getKnowledgePackages({ status: 'active' })

  const productById = new Map(products.map((product) => [product.id, product]))
  const sceneCounter = createCounter()
  const ipsCounter = createCounter()
  const productCounter = createCounter()
  const workflowStageCounter = createCounter()
  const workflowTaskCounter = createCounter()

  const matchedPackages = packages
    .map((packageItem) => ({
      packageItem,
      score: getMatchedScore(packageItem, tokens),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)

  matchedPackages.forEach(({ packageItem, score }) => {
    const product = productById.get(packageItem.productId)
    increaseCounter(sceneCounter, packageItem.sceneId, score)
    increaseCounter(ipsCounter, product?.ipsId, score)
    increaseCounter(productCounter, packageItem.productId, score)
    increaseCounter(workflowStageCounter, packageItem.workflowStageId ?? packageItem.documentTypeId, score)
    increaseCounter(workflowTaskCounter, packageItem.workflowTaskId, score)
  })

  const recommendation = {
    hasRecommendation: matchedPackages.length > 0,
    scene: getTopCounterItem(sceneCounter, scenes),
    ips: getTopCounterItem(ipsCounter, ipsList),
    product: getTopCounterItem(productCounter, products),
    workflowStage: getTopCounterItem(workflowStageCounter, workflowStages),
    workflowTask: getTopCounterItem(workflowTaskCounter, workflowTasks),
    matchedCount: matchedPackages.length,
  }

  return {
    ...recommendation,
    reason: recommendation.hasRecommendation
      ? formatReason(query, recommendation, matchedPackages[0]?.packageItem)
      : `暂未在本地知识包中识别到与“${query.trim()}”强相关的推荐维度，可以继续尝试更具体的客户需求关键词。`,
  }
}

export const recommendationService = {
  getRecommendations,
}
