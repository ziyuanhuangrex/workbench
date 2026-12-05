// Repository: https://github.com/ziyuanhuangrex/workbench
// Source: src/utils/filterKnowledgePackages.js
// Author: Ziyuan Huang | Manufacturing Knowledge Workbench
// Filter local knowledge packages by metadata and a case-insensitive keyword.
// Selected filters are combined with AND; searchable fields are matched with OR.
// Status defaults to active. Packages without a status use their file statuses.

function normalize(value) {
  return String(value ?? '').trim().toLowerCase()
}

function includesKeyword(values, keyword) {
  if (!keyword) return true
  return values.some((value) => normalize(value).includes(keyword))
}

export function filterKnowledgePackages(packages, filters = {}, dictionaries = {}) {
  const {
    sceneId,
    ipsId,
    productId,
    documentTypeId,
    workflowStageId,
    workflowTaskId,
    query,
    status = 'active',
  } = filters
  const keyword = normalize(query)

  // Build lookup maps once, then resolve related metadata for each package.
  const productsById = new Map(
    (dictionaries.products ?? []).map((product) => [product.id, product]),
  )
  const scenesById = new Map(
    (dictionaries.scenes ?? []).map((scene) => [scene.id, scene]),
  )
  const ipsById = new Map((dictionaries.ipsList ?? []).map((ips) => [ips.id, ips]))
  const documentTypesById = new Map(
    (dictionaries.documentTypes ?? []).map((documentType) => [
      documentType.id, documentType,
    ]),
  )
  const workflowStagesById = new Map(
    (dictionaries.workflowStages ?? []).map((workflowStage) => [
      workflowStage.id, workflowStage,
    ]),
  )
  const workflowTasksById = new Map(
    (dictionaries.workflowTasks ?? []).map((workflowTask) => [
      workflowTask.id, workflowTask,
    ]),
  )

  return packages.filter((item) => {
    const product = productsById.get(item.productId)
    const scene = scenesById.get(item.sceneId)
    const ips = ipsById.get(product?.ipsId)
    const documentType = documentTypesById.get(item.documentTypeId)
    const itemWorkflowStageId = item.workflowStageId ?? item.documentTypeId
    const itemWorkflowTaskId = item.workflowTaskId ?? ''
    const workflowStage = workflowStagesById.get(itemWorkflowStageId)
    const workflowTask = workflowTasksById.get(itemWorkflowTaskId)

    const packageDocuments = item.documents ?? item.files ?? []

    if (status && item.status && item.status !== status) return false
    if (status && !item.status &&
        !packageDocuments.some((document) => document.status === status)) return false
    if (sceneId && item.sceneId !== sceneId) return false
    if (ipsId && product?.ipsId !== ipsId) return false
    if (productId && item.productId !== productId) return false
    if (documentTypeId && item.documentTypeId !== documentTypeId) return false
    if (workflowStageId && itemWorkflowStageId !== workflowStageId) return false
    if (workflowTaskId && itemWorkflowTaskId !== workflowTaskId) return false

    // Match package fields, related metadata, or any attached document field.
    return includesKeyword(
      [
        item.name,
        item.description,
        ...(item.tags ?? []),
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
        ...packageDocuments.flatMap((document) => [
          document.name,
          document.title,
          document.description,
          document.format,
          document.type,
          document.materialType,
          document.owner,
          document.status,
          ...(document.tags ?? []),
        ]),
      ],
      keyword,
    )
  })
}
