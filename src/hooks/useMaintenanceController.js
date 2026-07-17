/**
 * ------------------------------------------------------------------
 * File Name   : useMaintenanceController.js
 * Module      : Hook
 * Description : 管理资料维护页的知识包和包内文件操作状态。
 * Responsibilities :
 *   - 维护列表态、详情态、表单和文件草稿状态。
 *   - 调用 documentService 完成知识包和文件增删改。
 *   - 为 MaintenancePage 提供 UI 所需数据和事件处理器。
 *
 * Dependencies :
 *   - React
 *   - documentService
 *   - maintenanceFormUtils
 *   - fileUtils
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { useMemo, useState } from 'react'
import { documentService } from '../services/documentService.js'
import { appConfig } from '../config/appConfig.js'
import { knowledgePackageDetailService } from '../services/knowledgePackageDetailService.js'
import { createId } from '../mappers/fileMapper.js'
import { inferFileSource } from '../utils/fileUtils.js'
import { useConfirmDialog } from './useConfirmDialog.js'
import {
  createEmptyPackageFileForm,
  createEmptyPackageForm,
  createEmptyProductForm,
  hydrateManagedPackage,
  normalizePackageFilePayload,
  normalizePackagePayload,
  normalizePackageUpdatePayload,
  normalizeSearchText,
  normalizeUploadedFilePayload,
} from '../utils/maintenanceFormUtils.js'

export function useMaintenanceController({
  packages,
  scenes,
  ipsItems,
  products,
  workflowStages,
  workflowTasks,
  onPackagesChange,
  onProductsChange,
  onResetKnowledgePacks,
}) {
  const confirm = useConfirmDialog()
  const [maintenanceMode, setMaintenanceMode] = useState('list')
  const [selectedPackageId, setSelectedPackageId] = useState(null)
  const [editingPackage, setEditingPackage] = useState(() =>
    createEmptyPackageForm(scenes, ipsItems, products),
  )
  const [fileDraft, setFileDraft] = useState(() => createEmptyPackageFileForm())
  const [packageSearch, setPackageSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [productFormOpen, setProductFormOpen] = useState(false)
  const [activeAdminTab, setActiveAdminTab] = useState('basic')
  const [editingFileId, setEditingFileId] = useState(null)
  const [maintenanceNotice, setMaintenanceNotice] = useState('')
  const [productForm, setProductForm] = useState(() =>
    createEmptyProductForm(ipsItems[0]?.id ?? ''),
  )

  const selectedPackage = packages.find((item) => item.id === selectedPackageId)
  const isPackageSaved = Boolean(selectedPackageId)
  const currentScene = scenes.find((scene) => scene.id === editingPackage.sceneId)
  const currentWorkflowStage = workflowStages.find(
    (workflowStage) => workflowStage.id === editingPackage.workflowStageId,
  )
  const currentWorkflowTask = workflowTasks.find(
    (workflowTask) => workflowTask.id === editingPackage.workflowTaskId,
  )
  const availableWorkflowTasks = workflowTasks.filter(
    (workflowTask) => workflowTask.workflowStageId === editingPackage.workflowStageId,
  )
  const selectedProduct = products.find((product) => product.id === editingPackage.productId)
  const selectedIps = ipsItems.find((ips) => ips.id === editingPackage.ipsId)
  const ipsById = useMemo(() => new Map(ipsItems.map((ips) => [ips.id, ips])), [ipsItems])

  const filteredProducts = useMemo(() => {
    const keyword = normalizeSearchText(productSearch)
    return products
      .filter((product) => product.ipsId === editingPackage.ipsId)
      .filter((product) => {
        if (!keyword) return true
        const ips = ipsById.get(product.ipsId)
        return [
          product.name,
          ips?.name,
          product.description,
          product.groupName,
          product.categoryName,
          ...(product.tags ?? []),
        ].some((value) => normalizeSearchText(value).includes(keyword))
      })
      .slice(0, 8)
  }, [editingPackage.ipsId, ipsById, productSearch, products])

  const filteredPackages = useMemo(() => {
    const keyword = normalizeSearchText(packageSearch)
    if (!keyword) return packages

    return packages.filter((item) => [
      item.name,
      item.description,
      item.sceneName,
      item.productName,
      item.workflowStageName,
      item.workflowTaskName,
      item.owner,
      item.status,
      ...(item.tags ?? []),
    ].some((value) => normalizeSearchText(value).includes(keyword)))
  }, [packageSearch, packages])

  function buildPackageForm(item) {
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

  function updateField(field, value) {
    setEditingPackage((current) => ({ ...current, [field]: value }))
  }

  function updateFileField(field, value) {
    setFileDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === 'url' ? { fileSource: inferFileSource(value) } : {}),
    }))
  }

  function resetPackageDraft() {
    setSelectedPackageId(null)
    setEditingPackage(createEmptyPackageForm(scenes, ipsItems, products))
    setFileDraft(createEmptyPackageFileForm())
    setEditingFileId(null)
    setProductSearch('')
    setProductFormOpen(false)
    setActiveAdminTab('basic')
  }

  function handleCreatePackageDraft() {
    resetPackageDraft()
    setMaintenanceNotice('')
    setMaintenanceMode('detail')
  }

  async function handleOpenPackage(item, tab = 'basic') {
    let sourcePackage = item

    if (appConfig.dataSource === 'api') {
      try {
        sourcePackage = await knowledgePackageDetailService.getKnowledgePackageDetail(item.id)
      } catch (error) {
        setMaintenanceNotice(error?.message ?? '知识包详情加载失败，请稍后重试。')
        return
      }
    }

    const product = products.find((entry) => entry.id === sourcePackage.productId)
    setSelectedPackageId(sourcePackage.id)
    setEditingPackage(buildPackageForm(sourcePackage))
    setProductSearch(product?.name ?? '')
    setFileDraft(createEmptyPackageFileForm())
    setEditingFileId(null)
    setProductFormOpen(false)
    setActiveAdminTab(tab)
    setMaintenanceNotice('')
    setMaintenanceMode('detail')
  }

  function handleReturnToPackageList() {
    resetPackageDraft()
    setMaintenanceMode('list')
  }

  function refreshPackage(response, notice) {
    const updatedPackage = hydrateManagedPackage(response.data, scenes, products, workflowStages, workflowTasks)
    onPackagesChange((current) =>
      current.map((item) => (item.id === selectedPackageId ? updatedPackage : item)),
    )
    setEditingPackage(buildPackageForm(updatedPackage))
    setMaintenanceNotice(notice)
  }

  function showMessage(description) {
    return confirm({
      title: '提示',
      description,
      confirmText: '知道了',
      cancelText: '',
    })
  }

  async function handlePackageSubmit(event) {
    event.preventDefault()
    if (!editingPackage.productId) {
      await showMessage('请先选择产品，或新增产品后再保存知识包。')
      return
    }
    if (!editingPackage.workflowStageId) {
      await showMessage('请选择工作流阶段。')
      return
    }
    if (!editingPackage.workflowTaskId) {
      await showMessage('请选择工作产出。')
      return
    }
    if (!String(editingPackage.owner ?? '').trim()) {
      await showMessage('请填写知识包负责人。')
      return
    }

    if (selectedPackageId) {
      const payload = normalizePackageUpdatePayload(editingPackage)
      const ok = await confirm({
        title: '确认保存知识包修改？',
        description: '系统将使用当前版本提交更新；如果知识包已被其他人更新，后端会返回版本冲突。',
        confirmText: '保存修改',
        cancelText: '取消',
      })
      if (!ok) return

      const response = await documentService.updateDocument(selectedPackageId, payload)
      response.success
        ? refreshPackage(response, '知识包已保存，知识检索页会同步更新。')
        : await showMessage(response.error ?? '知识包保存失败，请稍后重试。')
      return
    }

    const payload = normalizePackagePayload(editingPackage)
    const response = await documentService.uploadDocument(payload)
    if (response.success) {
      const createdPackage = hydrateManagedPackage(response.data, scenes, products, workflowStages, workflowTasks)
      onPackagesChange((current) => [createdPackage, ...current])
      setSelectedPackageId(createdPackage.id)
      setEditingPackage(buildPackageForm(createdPackage))
      if (appConfig.dataSource === 'api') {
        setMaintenanceMode('list')
        setMaintenanceNotice('知识包已创建，列表已刷新。')
      } else {
        setActiveAdminTab('files')
        setMaintenanceMode('detail')
        setMaintenanceNotice('知识包已创建，请继续维护包内文件。')
      }
    } else {
      await showMessage(response.error ?? '知识包创建失败，请检查信息后重试。')
    }
  }

  async function handleDeletePackage(packageOrId) {
    const targetPackage = typeof packageOrId === 'object'
      ? packageOrId
      : packages.find((item) => item.id === packageOrId)
    const id = targetPackage?.id ?? packageOrId
    const version = Number(targetPackage?.version ?? 1)
    const packageName = targetPackage?.name ?? '该知识包'
    const ok = await confirm({
      title: '确认删除知识包？',
      description: `正在删除：${packageName}\n\n删除后：\n• 知识包会被软删除并从检索结果中隐藏\n• 包内文件资产和文件版本不会被物理删除\n• 后端将使用当前版本号 ${version} 进行乐观锁校验\n• 无法在当前页面恢复`,
      confirmText: '删除知识包',
      cancelText: '取消',
      danger: true,
    })
    if (!ok) return

    const response = await documentService.deleteDocument(id, { version })
    if (response.success) {
      onPackagesChange((current) => current.filter((item) => item.id !== id))
      setMaintenanceNotice('知识包已删除，知识检索页会同步更新。')
      if (selectedPackageId === id) handleReturnToPackageList()
    } else {
      await showMessage(response.error ?? '知识包删除失败，请稍后重试。')
    }
  }

  async function ensureSelectedPackage() {
    if (selectedPackageId) return true
    await showMessage('请先保存知识包基础信息，再上传包内文件。')
    setActiveAdminTab('basic')
    return false
  }

  async function handleLocalFileSelect(fileList) {
    if (!(await ensureSelectedPackage())) return
    const uploadedDocuments = Array.from(fileList ?? [])
      .map((file, index) => {
        const response = documentService.uploadFile(file)
        return response.success ? normalizeUploadedFilePayload(response.data, index, selectedPackageId) : null
      })
      .filter(Boolean)
    if (uploadedDocuments.length === 0) return

    const response = documentService.addFilesToKnowledgePack(selectedPackageId, uploadedDocuments)
    response.success
      ? refreshPackage(response, '文件元数据已登记，知识检索页可立即检索。')
      : await showMessage(response.error ?? '文件元数据登记失败，请稍后重试。')
    setEditingFileId(null)
    setFileDraft(createEmptyPackageFileForm())
    setActiveAdminTab('files')
  }

  function handleIpsChange(ipsId) {
    setEditingPackage((current) => ({ ...current, ipsId, productId: '' }))
    setProductSearch('')
    setProductForm((current) => ({ ...current, ipsId }))
  }

  function handleFormSceneChange(sceneId) {
    setEditingPackage((current) => ({ ...current, sceneId, workflowStageId: '', workflowTaskId: '' }))
  }

  function handleFormWorkflowStageChange(workflowStageId) {
    setEditingPackage((current) => ({ ...current, workflowStageId, workflowTaskId: '' }))
  }

  function handleProductSelect(product) {
    setEditingPackage((current) => ({ ...current, ipsId: product.ipsId, productId: product.id }))
    setProductSearch(product.name)
  }

  function updateProductFormField(field, value) {
    setProductForm((current) => ({ ...current, [field]: value }))
  }

  async function handleCreateProduct() {
    if (!productForm.productName.trim() || !productForm.ipsId || !productForm.categoryName) {
      await showMessage('请填写产品名称，并选择 IPS 大类和一级属性。')
      return
    }
    const response = documentService.createProduct(productForm)
    if (!response.success) return
    const createdProduct = response.data
    onProductsChange((current) => [createdProduct, ...current])
    setEditingPackage((current) => ({ ...current, ipsId: createdProduct.ipsId, productId: createdProduct.id }))
    setProductSearch(createdProduct.name)
    setProductFormOpen(false)
    setProductForm(createEmptyProductForm(createdProduct.ipsId))
  }

  async function handleAddFile() {
    if (!(await ensureSelectedPackage())) return
    if (editingFileId) {
      const ok = await confirm({
        title: '确认覆盖已有数据？',
        description: '覆盖后原有数据将被替换，且无法恢复。',
        confirmText: '覆盖',
        cancelText: '取消',
        danger: true,
      })
      if (!ok) return
    }

    const nextFile = normalizePackageFilePayload(fileDraft, selectedPackageId)
    const response = editingFileId
      ? documentService.updateKnowledgeFile(selectedPackageId, editingFileId, nextFile)
      : documentService.addFilesToKnowledgePack(selectedPackageId, [nextFile])
    if (!response.success) {
      await showMessage(response.error ?? '文件保存失败，请稍后重试。')
      return
    }
    refreshPackage(response, editingFileId ? '文件信息已保存。' : '文件已加入当前知识包。')
    setEditingFileId(null)
    setFileDraft(createEmptyPackageFileForm())
  }

  async function handleRemoveFile(fileId) {
    if (!(await ensureSelectedPackage())) return
    const ok = await confirm({
      title: '确认从知识包移除文件？',
      description: '该文件将从当前知识包移除，但不会代表真实文件资产或历史版本已被删除。\n此操作不可撤销。',
      confirmText: '移除文件',
      cancelText: '取消',
      danger: true,
    })
    if (!ok) return

    const response = documentService.deleteKnowledgeFile(selectedPackageId, fileId)
    if (!response.success) {
      await showMessage(response.error ?? '文件删除失败，请稍后重试。')
      return
    }
    refreshPackage(response, '文件已从当前知识包中移除。')
    if (editingFileId === fileId) {
      setEditingFileId(null)
      setFileDraft(createEmptyPackageFileForm())
    }
  }

  function handleEditFile(document) {
    setEditingFileId(document.id)
    setFileDraft({
      title: document.title ?? document.name ?? '',
      name: document.name ?? document.title ?? '',
      format: document.format ?? '',
      size: document.size ?? '',
      lastModified: document.lastModified ?? '',
      description: document.description ?? '',
      tags: Array.isArray(document.tags) ? document.tags.join(', ') : document.tags ?? '',
      fileSource: document.fileSource ?? inferFileSource(document.url),
      url: document.url ?? '',
      fileAssetId: document.fileAssetId ?? '',
      fileVersionId: createId('file-version'),
      originalFilename: document.originalFilename ?? document.fileName ?? document.name ?? document.title ?? '',
      displayName: document.displayName ?? document.title ?? document.name ?? '',
      mimeType: document.mimeType ?? '',
      extension: document.extension ?? document.format ?? '',
      fileSize: document.fileSize ?? document.size ?? '',
      fileHash: '',
      materialTypeId: document.materialTypeId ?? '',
      versionNo: (Number(document.versionNo) || 1) + 1,
      uploadStatus: 'pending',
      previewStatus: 'unavailable',
      virusScanStatus: 'skipped',
      downloadPermission: document.downloadPermission ?? document.permissionLevel ?? 'department',
      storageProvider: document.storageProvider ?? 'metadata-only',
      objectKey: document.objectKey ?? '',
      previewUrl: document.previewUrl ?? '',
      downloadUrl: document.downloadUrl ?? document.url ?? '',
      uploadedBy: document.uploadedBy ?? document.owner ?? '',
      owner: document.owner ?? '',
      updatedAt: document.updatedAt ?? document.lastModified?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
      status: document.status ?? 'active',
    })
    setActiveAdminTab('files')
  }

  async function handleMoveFile(fileId, direction) {
    if (!(await ensureSelectedPackage())) return
    const currentIndex = editingPackage.documents.findIndex((document) => document.id === fileId)
    const nextIndex = currentIndex + direction
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= editingPackage.documents.length) return

    const nextDocuments = [...editingPackage.documents]
    const [movedDocument] = nextDocuments.splice(currentIndex, 1)
    nextDocuments.splice(nextIndex, 0, movedDocument)
    const response = documentService.updateDocument(selectedPackageId, {
      ...normalizePackagePayload(editingPackage),
      documents: nextDocuments,
      files: nextDocuments,
    })
    response.success
      ? refreshPackage(response, '包内文件顺序已保存。')
      : await showMessage(response.error ?? '文件排序保存失败，请稍后重试。')
  }

  function getProductBadges(product) {
    const ips = ipsById.get(product.ipsId)
    return [ips?.name, product.categoryName || product.groupName, ...(product.tags ?? [])].filter(Boolean)
  }

  async function handleResetDemoData() {
    const ok = await confirm({
      title: '确认重置演示数据？',
      description: '将清除当前浏览器保存的所有演示数据，并恢复默认演示知识包。\n此操作不可撤销。',
      confirmText: '重置',
      cancelText: '取消',
      danger: true,
    })
    if (!ok) return

    onPackagesChange(onResetKnowledgePacks())
    setMaintenanceNotice('演示数据已重置。')
    handleReturnToPackageList()
  }

  return {
    activeAdminTab,
    availableWorkflowTasks,
    currentScene,
    currentWorkflowStage,
    currentWorkflowTask,
    editingFileId,
    editingPackage,
    fileDraft,
    filteredPackages,
    filteredProducts,
    getProductBadges,
    handleAddFile,
    handleCreatePackageDraft,
    handleCreateProduct,
    handleDeletePackage,
    handleEditFile,
    handleFormSceneChange,
    handleFormWorkflowStageChange,
    handleIpsChange,
    handleLocalFileSelect,
    handleMoveFile,
    handleOpenPackage,
    handlePackageSubmit,
    handleProductSelect,
    handleRemoveFile,
    handleResetDemoData,
    handleReturnToPackageList,
    isPackageSaved,
    maintenanceMode,
    maintenanceNotice,
    packageSearch,
    productForm,
    productFormOpen,
    productSearch,
    selectedIps,
    selectedPackage,
    selectedPackageId,
    selectedProduct,
    setActiveAdminTab,
    setEditingFileId,
    setFileDraft,
    setPackageSearch,
    setProductForm,
    setProductFormOpen,
    setProductSearch,
    updateField,
    updateFileField,
    updateProductFormField,
  }
}
