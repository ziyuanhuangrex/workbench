/**
 * ------------------------------------------------------------------
 * File Name   : filterDocuments.js
 * Module      : 工具层
 * Description : 按维度、状态和搜索关键词过滤文件记录。
 * Responsibilities :
 *   - 对场景、IPS、产品和工作流字段执行渐进式 AND 筛选。
 *   - 在文件元数据和关联字典中匹配搜索文本。
 *   - 保持文件筛选逻辑纯函数化，便于复用和迁移。
 *
 * Dependencies :
 *   - 无
 *
 * Future :
 *   - 后续可迁移为后端搜索或索引数据库查询。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

function normalize(value) {
  return String(value ?? '').trim().toLowerCase()
}

function includesKeyword(values, keyword) {
  if (!keyword) return true
  return values.some((value) => normalize(value).includes(keyword))
}

export function filterDocuments(documents, filters = {}, dictionaries = {}) {
  const {
    sceneId,
    ipsId,
    groupId,
    productId,
    documentTypeId,
    workflowStageId,
    workflowTaskId,
    query,
    status = 'active',
  } = filters
  const keyword = normalize(query)
  const productsById = new Map((dictionaries.products ?? []).map((product) => [product.id, product]))
  const scenesById = new Map((dictionaries.scenes ?? []).map((scene) => [scene.id, scene]))
  const ipsById = new Map((dictionaries.ipsList ?? []).map((ips) => [ips.id, ips]))
  const documentTypesById = new Map(
    (dictionaries.documentTypes ?? []).map((documentType) => [documentType.id, documentType]),
  )
  const workflowStagesById = new Map(
    (dictionaries.workflowStages ?? []).map((workflowStage) => [workflowStage.id, workflowStage]),
  )
  const workflowTasksById = new Map(
    (dictionaries.workflowTasks ?? []).map((workflowTask) => [workflowTask.id, workflowTask]),
  )

  return documents.filter((document) => {
    const product = productsById.get(document.productId)
    const scene = scenesById.get(document.sceneId)
    const ips = ipsById.get(product?.ipsId)
    const documentType = documentTypesById.get(document.documentTypeId)
    const documentWorkflowStageId = document.workflowStageId ?? document.documentTypeId
    const documentWorkflowTaskId = document.workflowTaskId ?? ''
    const workflowStage = workflowStagesById.get(documentWorkflowStageId)
    const workflowTask = workflowTasksById.get(documentWorkflowTaskId)

    if (status && document.status !== status) return false
    if (sceneId && document.sceneId !== sceneId) return false
    if (ipsId && product?.ipsId !== ipsId) return false
    if (groupId && product?.groupId !== groupId) return false
    if (productId && document.productId !== productId) return false
    if (documentTypeId && document.documentTypeId !== documentTypeId) return false
    if (workflowStageId && documentWorkflowStageId !== workflowStageId) return false
    if (workflowTaskId && documentWorkflowTaskId !== workflowTaskId) return false

    return includesKeyword(
      [
        document.name,
        document.fileName,
        document.fileFormat,
        document.fileSource,
        document.permissionLevel,
        document.description,
        ...(document.tags ?? []),
        product?.name,
        product?.categoryName,
        product?.groupName,
        product?.legacyCategoryName,
        ips?.name,
        ips?.description,
        scene?.name,
        scene?.description,
        documentType?.name,
        documentType?.description,
        workflowStage?.name,
        workflowStage?.description,
        workflowTask?.name,
      ],
      keyword,
    )
  })
}
