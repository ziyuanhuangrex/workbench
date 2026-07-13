/**
 * ------------------------------------------------------------------
 * File Name   : recentUsageUtils.js
 * Module      : 工具层
 * Description : 将知识包和文件记录转换为最近使用条目。
 * Responsibilities :
 *   - 生成知识包最近使用记录。
 *   - 生成包内文件最近使用记录。
 *
 * Dependencies :
 *   - 无
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export function createRecentPackageItem(packageItem) {
  return {
    id: `package:${packageItem.id}`,
    entityId: packageItem.id,
    type: 'package',
    name: packageItem.name,
    sceneId: packageItem.sceneId,
    sceneName: packageItem.sceneName,
    ipsId: packageItem.ips?.id ?? packageItem.product?.ipsId,
    productId: packageItem.productId,
    productName: packageItem.productName,
    workflowStageId: packageItem.workflowStageId,
    workflowTaskId: packageItem.workflowTaskId,
  }
}

export function createRecentFileItem(packageItem, documentItem) {
  return {
    id: `file:${packageItem.id}:${documentItem.id}`,
    entityId: documentItem.id,
    packageId: packageItem.id,
    type: 'file',
    name: documentItem.title ?? documentItem.name,
    sceneId: packageItem.sceneId,
    sceneName: packageItem.sceneName,
    ipsId: packageItem.ips?.id ?? packageItem.product?.ipsId,
    productId: packageItem.productId,
    productName: packageItem.productName,
    workflowStageId: packageItem.workflowStageId,
    workflowTaskId: packageItem.workflowTaskId,
    url: documentItem.url,
  }
}
