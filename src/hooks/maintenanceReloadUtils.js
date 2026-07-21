import { hydrateManagedPackage } from '../utils/maintenanceFormUtils.js'

export function buildMaintenancePackageForm(item, { scenes = [], ipsItems = [], products = [] } = {}) {
  const product = products.find((entry) => entry.id === item.productId)
  return {
    code: item.code ?? '',
    version: item.version ?? 1,
    name: item.name ?? '',
    sceneId: item.sceneId ?? scenes[0]?.id ?? '',
    ipsId: product?.ipsId ?? item.ips?.id ?? ipsItems[0]?.id ?? '',
    productId: item.productId ?? '',
    workflowStageId: item.workflowStageId ?? item.documentTypeId ?? '',
    workflowTaskId: item.workflowTaskId ?? '',
    tags: (item.tags ?? []).join(', '),
    description: item.description ?? '',
    owner: item.owner ?? '',
    status: String(item.status ?? 'active').toLowerCase(),
    sortOrder: item.sortOrder ?? 0,
    isEnabled: item.isEnabled === undefined ? true : Boolean(item.isEnabled),
    documents: item.documents ?? [],
  }
}

export async function reloadKnowledgePackageDetail({
  selectedPackageId,
  scenes,
  ipsItems,
  products,
  workflowStages,
  workflowTasks,
  getKnowledgePackageDetail,
  onPackagesChange,
  setEditingPackage,
  setMaintenanceNotice,
  showMessage,
  notice,
}) {
  if (!selectedPackageId) return null

  try {
    const detail = await getKnowledgePackageDetail(selectedPackageId)
    const updatedPackage = hydrateManagedPackage(detail, scenes, products, workflowStages, workflowTasks)

    onPackagesChange((current) =>
      current.map((item) => (item.id === selectedPackageId ? updatedPackage : item)),
    )
    setEditingPackage(buildMaintenancePackageForm(updatedPackage, { scenes, ipsItems, products }))
    if (notice) setMaintenanceNotice(notice)

    return updatedPackage
  } catch (error) {
    await showMessage(error?.message ?? '知识包详情刷新失败，请稍后重试。')
    return null
  }
}