/**
 * ------------------------------------------------------------------
 * File Name   : knowledgePackages.js
 * Module      : 数据层
 * Description : 基于文件元数据生成本地示例 知识包数据。
 * Responsibilities :
 *   - 将单个文件资料转换为知识包记录。
 *   - 规范化知识包内文件结构，供结果展开展示。
 *   - 为 知识包工作流提供本地种子数据。
 *
 * Dependencies :
 *   - documents
 *
 * Future :
 *   - 后续可支持由公司知识平台持久化维护的多文件知识包。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { documents } from './documents.js'

function toPackageDocument(document) {
  return {
    id: `${document.id}-file`,
    title: document.fileName ?? document.name,
    format: document.fileFormat ?? 'link',
    url: document.url,
    owner: document.owner,
    updatedAt: document.updatedAt,
    status: document.status,
  }
}

export const knowledgePackages = documents.map((document) => ({
  id: `pkg-${document.id}`,
  name: document.name,
  sceneId: document.sceneId,
  productId: document.productId,
  documentTypeId: document.documentTypeId,
  workflowStageId: document.workflowStageId ?? document.documentTypeId,
  workflowTaskId: document.workflowTaskId ?? '',
  tags: document.tags,
  description: document.description,
  documents: [toPackageDocument(document)],
}))
