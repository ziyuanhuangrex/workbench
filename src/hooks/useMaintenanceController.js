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
import { inferFileSource } from '../utils/fileUtils.js'
import {
  createEmptyPackageFileForm,
  createEmptyPackageForm,
  createEmptyProductForm,
  hydrateManagedPackage,
  normalizePackageFilePayload,
  normalizePackagePayload,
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
      name: item.name ?? '',
      sceneId: item.sceneId ?? scenes[0]?.id ?? '',
      ipsId: product?.ipsId ?? item.ips?.id ?? ipsItems[0]?.id ?? '',
      productId: item.productId ?? '',
      workflowStageId: item.workflowStageId ?? item.documentTypeId ?? '',
      workflowTaskId: item.workflowTaskId ?? '',
      tags: (item.tags ?? []).join(', '),
      description: item.description ?? '',
      owner: item.owner ?? '',
      status: item.status ?? 'active',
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

  function handleOpenPackage(item, tab = 'basic') {
    const product = products.find((entry) => entry.id === item.productId)
    setSelectedPackageId(item.id)
    setEditingPackage(buildPackageForm(item))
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

  function handlePackageSubmit(event) {
    event.preventDefault()
    if (!editingPackage.productId) {
      window.alert('请先选择产品，或新增产品后再保存知识包。')
      return
    }

    const payload = normalizePackagePayload(editingPackage)
    if (selectedPackageId) {
      const response = documentService.updateDocument(selectedPackageId, payload)
      response.success
        ? refreshPackage(response, '知识包已保存，知识检索页会同步更新。')
        : window.alert(response.error ?? '知识包保存失败，请稍后重试。')
      return
    }

    const response = documentService.uploadDocument(payload)
    if (response.success) {
      const createdPackage = hydrateManagedPackage(response.data, scenes, products, workflowStages, workflowTasks)
      onPackagesChange((current) => [createdPackage, ...current])
      setSelectedPackageId(createdPackage.id)
      setEditingPackage(buildPackageForm(createdPackage))
      setActiveAdminTab('files')
      setMaintenanceMode('detail')
      setMaintenanceNotice('知识包已创建，请继续维护包内文件。')
    } else {
      window.alert(response.error ?? '知识包创建失败，请检查信息后重试。')
    }
  }

  function handleDeletePackage(id) {
    const response = documentService.deleteDocument(id)
    if (response.success) {
      onPackagesChange((current) => current.filter((item) => item.id !== id))
      setMaintenanceNotice('知识包已删除，知识检索页会同步更新。')
      if (selectedPackageId === id) handleReturnToPackageList()
    }
  }

  function ensureSelectedPackage() {
    if (selectedPackageId) return true
    window.alert('请先保存知识包基础信息，再上传包内文件。')
    setActiveAdminTab('basic')
    return false
  }

  function handleLocalFileSelect(fileList) {
    if (!ensureSelectedPackage()) return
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
      : window.alert(response.error ?? '文件元数据登记失败，请稍后重试。')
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

  function handleCreateProduct() {
    if (!productForm.productName.trim() || !productForm.ipsId || !productForm.categoryName) {
      window.alert('请填写产品名称，并选择 IPS 大类和一级属性。')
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

  function handleAddFile() {
    if (!ensureSelectedPackage()) return
    const nextFile = normalizePackageFilePayload(fileDraft, selectedPackageId)
    const response = editingFileId
      ? documentService.updateKnowledgeFile(selectedPackageId, editingFileId, nextFile)
      : documentService.addFilesToKnowledgePack(selectedPackageId, [nextFile])
    if (!response.success) {
      window.alert(response.error ?? '文件保存失败，请稍后重试。')
      return
    }
    refreshPackage(response, editingFileId ? '文件信息已保存。' : '文件已加入当前知识包。')
    setEditingFileId(null)
    setFileDraft(createEmptyPackageFileForm())
  }

  function handleRemoveFile(fileId) {
    if (!ensureSelectedPackage()) return
    const response = documentService.deleteKnowledgeFile(selectedPackageId, fileId)
    if (!response.success) {
      window.alert(response.error ?? '文件删除失败，请稍后重试。')
      return
    }
    refreshPackage(response, '文件已从当前知识包中删除。')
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
      owner: document.owner ?? '',
      updatedAt: document.updatedAt ?? document.lastModified?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
      status: document.status ?? 'active',
    })
    setActiveAdminTab('files')
  }

  function handleMoveFile(fileId, direction) {
    if (!ensureSelectedPackage()) return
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
      : window.alert(response.error ?? '文件排序保存失败，请稍后重试。')
  }

  function getProductBadges(product) {
    const ips = ipsById.get(product.ipsId)
    return [ips?.name, product.categoryName || product.groupName, ...(product.tags ?? [])].filter(Boolean)
  }

  function handleResetDemoData() {
    if (!window.confirm('确定要重置演示数据吗？这会清除当前本地新增的知识包记录。')) return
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
