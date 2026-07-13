/**
 * ------------------------------------------------------------------
 * File Name   : recommendationUtils.js
 * Module      : 工具层
 * Description : 为需求识别推荐区统计结果维度分布。
 * Responsibilities :
 *   - 按场景、IPS、产品和工作流维度聚合匹配结果。
 *   - 生成推荐展示组件需要的数据结构。
 *
 * Dependencies :
 *   - 无
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export function buildRecommendationGroups(results) {
  return [
    { label: '可能关联场景', items: countTopItems(results, 'sceneName') },
    { label: '可能关联 IPS', items: countTopItems(results, 'ipsName') },
    { label: '可能关联产品', items: countTopItems(results, 'productName') },
    { label: '可能关联工作流', items: countTopItems(results, 'workflowStageName') },
    { label: '可能关联工作产出', items: countTopItems(results, 'workflowTaskName') },
  ]
}

export function countTopItems(results, key) {
  const counts = results.reduce((map, result) => {
    const value = result[key]
    if (!value) return map
    map.set(value, (map.get(value) ?? 0) + 1)
    return map
  }, new Map())

  return Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
}
