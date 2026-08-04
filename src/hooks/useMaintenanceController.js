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

import { useEffect, useMemo, useRef, useState } from 'react'
import { documentService } from '../services/documentService.js'
import { maintenanceApiService } from '../services/maintenanceApiService.js'
import { appConfig } from '../config/appConfig.js'
import { fileService } from '../services/fileService.js'
import { knowledgePackageDetailService } from '../services/knowledgePackageDetailService.js'
import { createId } from '../mappers/fileMapper.js'
import { formatDisplayFileSize, inferFileSource } from '../utils/fileUtils.js'
import { buildMaintenancePackageForm, reloadKnowledgePackageDetail } from './maintenanceReloadUtils.js'
import {
  downloadBlobResponse,
  getFilePreviewKey,
  handleOpenDocument,
  isPreviewSupported,
  previewBlobResponse,
} from '../utils/documentViewUtils.js'
import { useConfirmDialog } from './useConfirmDialog.js'
import { getProductCreateErrorFeedback, mergeCreatedProduct, validateProductForm } from '../utils/productCreationUtils.js'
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

function normalizeExtension(value) {
  return String(value ?? '')
    .trim()
    .replace(/^\./, '')
    .toLowerCase()
}

function inferExtensionFromFilename(value) {
  const text = String(value ?? '').trim()
  if (!text.includes('.')) return ''
  return normalizeExtension(text.split('.').pop())
}

function inferMimeTypeFromExtension(extension) {
  const mimeTypes = {
    pdf: 'application/pdf',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    mp4: 'video/mp4',
    txt: 'text/plain',
    md: 'text/markdown',
  }

  return mimeTypes[normalizeExtension(extension)] ?? 'application/octet-stream'
}

function createEmptyFileUploadDraft() {
  return {
    file: null,
    displayName: '',
    description: '',
    targetFileAssetId: '',
    targetFileName: '',
    targetCurrentVersion: '',
    targetFileType: '',
    targetUpdatedAt: '',
    changeLog: '',
    duplicateResolution: '',
  }
}

function validateFileUploadDraft(draft) {
  const file = draft.file
  if (!file) return '请选择一个要上传的文件。'
  if (!file.name || file.name.includes('/') || file.name.includes('\\') || file.name.includes('..')) return '文件名不合法。'
  if (file.size <= 0) return '不允许上传空文件。'
  if (file.size > appConfig.maxUploadSize) return `文件大小不能超过 ${Math.round(appConfig.maxUploadSize / 1024 / 1024)} MB。`
  if (!inferExtensionFromFilename(file.name)) return '文件必须包含扩展名。'
  return ''
}

function normalizeFileUploadMetadata(draft) {
  const file = draft.file
  const extension = inferExtensionFromFilename(file.name)
  return {
    originalFilename: file.name,
    displayName: String(draft.displayName || file.name).trim(),
    description: String(draft.description ?? '').trim(),
    extension,
    mimeType: file.type || inferMimeTypeFromExtension(extension),
    size: file.size,
    targetFileAssetId: String(draft.targetFileAssetId ?? '').trim() || undefined,
    changeLog: String(draft.changeLog ?? '').trim() || undefined,
    duplicateResolution: String(draft.duplicateResolution ?? '').trim() || undefined,
  }
}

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
  const [fileSaveLoading, setFileSaveLoading] = useState(false)
  const [fileSaveError, setFileSaveError] = useState('')
  const [packageSearch, setPackageSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [productFormOpen, setProductFormOpen] = useState(false)
  const [productCreateLoading, setProductCreateLoading] = useState(false)
  const [productCreateError, setProductCreateError] = useState(null)
  const productCreatePendingRef = useRef(false)
  const [activeAdminTab, setActiveAdminTab] = useState('basic')
  const [editingFileId, setEditingFileId] = useState(null)
  const [maintenanceNotice, setMaintenanceNotice] = useState('')
  const [demoResetLoading, setDemoResetLoading] = useState(false)
  const [fileAssetSelectorOpen, setFileAssetSelectorOpen] = useState(false)
  const [fileAssetSearch, setFileAssetSearch] = useState('')
  const [fileAssetPage, setFileAssetPage] = useState(1)
  const [fileAssetResult, setFileAssetResult] = useState({
    items: [],
    total: 0,
    page: 1,
    pageSize: 8,
  })
  const [fileAssetLoading, setFileAssetLoading] = useState(false)
  const [fileAssetError, setFileAssetError] = useState('')
  const [selectedFileAssetId, setSelectedFileAssetId] = useState('')
  const [fileAssetBindingError, setFileAssetBindingError] = useState('')
  const [fileAssetBindingLoading, setFileAssetBindingLoading] = useState(false)
  const [pendingFileAssetToBind, setPendingFileAssetToBind] = useState(null)
  const [fileAssetDeletingId, setFileAssetDeletingId] = useState('')
  const [fileUploadConflict, setFileUploadConflict] = useState(null)
  const [fileUploadConflictTargetId, setFileUploadConflictTargetId] = useState('')
  const [fileUploadOpen, setFileUploadOpen] = useState(false)
  const [fileUploadDraft, setFileUploadDraft] = useState(() => createEmptyFileUploadDraft())
  const [fileUploadStage, setFileUploadStage] = useState('idle')
  const [fileUploadError, setFileUploadError] = useState('')
  const [expandedVersionFileId, setExpandedVersionFileId] = useState('')
  const [fileVersionsByAsset, setFileVersionsByAsset] = useState({})
  const [fileVersionLoadingAssetId, setFileVersionLoadingAssetId] = useState('')
  const [fileVersionError, setFileVersionError] = useState('')
  const [previewPendingKey, setPreviewPendingKey] = useState('')
  const previewPendingRef = useRef(new Set())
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
  const linkedFileAssetIds = useMemo(() => new Set(
    editingPackage.documents
      .map((document) => document.fileAssetId)
      .filter(Boolean),
  ), [editingPackage.documents])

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

  useEffect(() => {
    if (!fileAssetSelectorOpen || appConfig.dataSource !== 'api') return undefined

    let cancelled = false

    async function loadFileAssets() {
      setFileAssetLoading(true)
      setFileAssetError('')

      try {
        const response = await fileService.listFiles({
          keyword: fileAssetSearch,
          page: fileAssetPage,
          pageSize: 8,
          status: 'ACTIVE',
          isEnabled: true,
          sortBy: 'updatedAt',
          sortOrder: 'desc',
        })

        if (cancelled) return

        if (response?.success) {
          const loadedItems = response.data?.items ?? []
          const items = pendingFileAssetToBind
            ? [
                pendingFileAssetToBind,
                ...loadedItems.filter((item) => item.id !== pendingFileAssetToBind.id),
              ]
            : loadedItems

          setFileAssetResult({
            items,
            total: Math.max(response.data?.total ?? 0, items.length),
            page: response.data?.page ?? fileAssetPage,
            pageSize: response.data?.pageSize ?? 8,
          })
        } else {
          setFileAssetResult({ items: [], total: 0, page: fileAssetPage, pageSize: 8 })
          setFileAssetError(response?.error ?? '文件资产加载失败，请稍后重试。')
        }
      } catch (error) {
        if (cancelled) return
        setFileAssetResult({ items: [], total: 0, page: fileAssetPage, pageSize: 8 })
        setFileAssetError(error?.message ?? '文件资产加载失败，请稍后重试。')
      } finally {
        if (!cancelled) setFileAssetLoading(false)
      }
    }

    loadFileAssets()

    return () => {
      cancelled = true
    }
  }, [fileAssetPage, fileAssetSearch, fileAssetSelectorOpen, pendingFileAssetToBind])

  function buildPackageForm(item) {
    return buildMaintenancePackageForm(item, { scenes, ipsItems, products })
  }

  function updateField(field, value) {
    setEditingPackage((current) => ({ ...current, [field]: value }))
  }

  function updateFileField(field, value) {
    setFileSaveError('')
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
    setFileAssetSelectorOpen(false)
    setFileUploadOpen(false)
    setFileUploadDraft(createEmptyFileUploadDraft())
    setFileUploadStage('idle')
    setFileUploadError('')
    setPendingFileAssetToBind(null)
    setSelectedFileAssetId('')
    setFileAssetSearch('')
    setFileAssetPage(1)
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
    setFileAssetSelectorOpen(false)
    setFileUploadOpen(false)
    setFileUploadDraft(createEmptyFileUploadDraft())
    setFileUploadStage('idle')
    setFileUploadError('')
    setPendingFileAssetToBind(null)
    setSelectedFileAssetId('')
    setFileAssetSearch('')
    setFileAssetPage(1)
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

  async function reloadSelectedPackage(notice) {
    return reloadKnowledgePackageDetail({
      selectedPackageId,
      scenes,
      ipsItems,
      products,
      workflowStages,
      workflowTasks,
      getKnowledgePackageDetail: knowledgePackageDetailService.getKnowledgePackageDetail,
      onPackagesChange,
      setEditingPackage,
      setMaintenanceNotice,
      showMessage,
      notice,
    })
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
    if (appConfig.dataSource === 'api') {
      await showMessage('API 模式暂不接入真实上传。请使用“添加已有文件”选择数据库中的文件资产。')
      return
    }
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
    setProductCreateError(null)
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
    setProductForm((current) => field === 'ipsId'
      ? { ...current, ipsId: value, categoryName: '' }
      : { ...current, [field]: value })
    setProductCreateError(null)
  }

  function handleOpenProductForm(ipsId, productName = '') {
    setProductForm(createEmptyProductForm(ipsId, productName))
    setProductCreateError(null)
    setProductFormOpen(true)
  }

  function handleCloseProductForm() {
    setProductCreateError(null)
    setProductFormOpen(false)
  }

  async function handleCreateProduct() {
    if (productCreatePendingRef.current) return
    const validationError = validateProductForm(productForm)
    if (validationError) {
      setProductCreateError(getProductCreateErrorFeedback({ status: 400, code: 'VALIDATION_ERROR' }))
      return
    }
    productCreatePendingRef.current = true
    setProductCreateLoading(true)
    setProductCreateError(null)
    try {
      const response = await documentService.createProduct(productForm)
      if (!response?.success || !response.data?.id) {
        setProductCreateError(getProductCreateErrorFeedback(response ?? '产品保存失败'))
        return
      }
      const createdProduct = response.data
      let nextProducts = mergeCreatedProduct(products, createdProduct)
      if (appConfig.dataSource === 'api') {
        try {
          nextProducts = await maintenanceApiService.getProducts()
        } catch {
          nextProducts = mergeCreatedProduct(products, createdProduct)
        }
      }
      onProductsChange(nextProducts)
      setEditingPackage((current) => ({ ...current, ipsId: createdProduct.ipsId, productId: createdProduct.id }))
      setProductSearch(createdProduct.name)
      setProductFormOpen(false)
      setProductForm(createEmptyProductForm(createdProduct.ipsId))
    } catch (error) {
      setProductCreateError(getProductCreateErrorFeedback(error))
    } finally {
      productCreatePendingRef.current = false
      setProductCreateLoading(false)
    }
  }

  async function handleAddFile() {
    if (fileSaveLoading) return
    if (!(await ensureSelectedPackage())) return
    if (!editingFileId) {
      setFileSaveError('请从具体文件卡片打开“配置检索元数据”。')
      return
    }
    if (appConfig.dataSource === 'api' && !String(fileDraft.fileAssetId ?? '').trim()) {
        setFileSaveError('目标文件不存在，请关闭窗口后重新打开。')
        return
    }
    setFileSaveLoading(true)
    setFileSaveError('')
    try {
      const nextFile = normalizePackageFilePayload(fileDraft, selectedPackageId)
      const response = await documentService.updateKnowledgeFile(selectedPackageId, editingFileId, nextFile)
      if (!response.success) {
        setFileSaveError(response.error ?? '检索元数据保存失败，请稍后重试。')
        return
      }
      refreshPackage(response, '文件检索元数据已保存。')
      setEditingFileId(null)
      setFileDraft(createEmptyPackageFileForm())
      setFileSaveError('')
    } catch (error) {
      setFileSaveError(error?.message ?? '检索元数据保存失败，请稍后重试。')
    } finally {
      setFileSaveLoading(false)
    }
  }

  function handleCloseFileMetadata() {
    if (fileSaveLoading) return
    setEditingFileId(null)
    setFileDraft(createEmptyPackageFileForm())
    setFileSaveError('')
  }

  async function handleOpenFileAssetSelector() {
    if (!(await ensureSelectedPackage())) return
    if (appConfig.dataSource !== 'api') return

    setEditingFileId(null)
    setFileDraft(createEmptyPackageFileForm())
    setSelectedFileAssetId('')
    setFileAssetSearch('')
    setFileAssetPage(1)
    setFileAssetError('')
    setFileAssetBindingError('')
    setPendingFileAssetToBind(null)
    setFileAssetSelectorOpen(true)
  }

  function handleCloseFileAssetSelector() {
    if (fileAssetBindingLoading) return
    setFileAssetSelectorOpen(false)
    setSelectedFileAssetId('')
    setFileAssetBindingError('')
    setPendingFileAssetToBind(null)
  }

  function handleFileAssetSearchChange(value) {
    setFileAssetSearch(value)
    setFileAssetPage(1)
    setSelectedFileAssetId('')
    setFileAssetBindingError('')
  }

  async function handleConfirmFileAssetSelection() {
    if (fileAssetBindingLoading) return
    if (!(await ensureSelectedPackage())) return
    const selectedAsset = fileAssetResult.items.find((item) => item.id === selectedFileAssetId)
    setFileAssetBindingError('')

    if (!selectedAsset) {
      await showMessage('请先选择一个文件资产。')
      return
    }

    if (linkedFileAssetIds.has(selectedAsset.id)) {
      await showMessage('该文件资产已经在当前知识包中，无需重复添加。')
      return
    }

    setFileAssetBindingLoading(true)
    try {
      const response = await documentService.addFilesToKnowledgePack(selectedPackageId, [createPackageFileDraftFromAsset(selectedAsset)])
      if (!response.success) {
        const errorMessage = response.error ?? '文件资产绑定失败，请稍后重试。'
        setFileAssetBindingError(errorMessage)
        setPendingFileAssetToBind(selectedAsset)
        return
      }

      refreshPackage(response, '文件资产已加入当前知识包。')
      setFileAssetSelectorOpen(false)
      setSelectedFileAssetId('')
      setFileAssetBindingError('')
      setPendingFileAssetToBind(null)
      setFileDraft(createEmptyPackageFileForm())
    } catch (error) {
      setFileAssetBindingError(error?.message ?? '文件资产绑定失败，请稍后重试。')
      setPendingFileAssetToBind(selectedAsset)
    } finally {
      setFileAssetBindingLoading(false)
    }
  }


  function handleOpenFileUpload(targetDocument = null) {
    if (appConfig.dataSource !== 'api') {
      setFileUploadError('localStorage 模式不支持真实文件上传，请切换 API 模式。')
      setFileUploadOpen(true)
      return
    }

    const targetFileAssetId = String(targetDocument?.fileAssetId ?? targetDocument?.id ?? '').trim()
    setFileUploadDraft({
      ...createEmptyFileUploadDraft(),
      targetFileAssetId,
      targetFileName: targetDocument?.currentFileName
        ?? targetDocument?.currentVersion?.originalFilename
        ?? targetDocument?.fileAsset?.originalFilename
        ?? targetDocument?.originalFilename
        ?? targetDocument?.name
        ?? targetDocument?.title
        ?? '',
      targetCurrentVersion: targetDocument?.currentVersion?.versionNumber ?? targetDocument?.versionNumber ?? '',
      targetFileType: targetDocument?.format ?? targetDocument?.extension ?? '',
      targetUpdatedAt: targetDocument?.updatedAt ?? '',
      displayName: '',
      description: targetDocument?.description ?? '',
      changeLog: targetFileAssetId ? '上传新版本' : '',
    })
    setFileUploadStage('idle')
    setFileUploadError('')
    setFileUploadOpen(true)
  }

  function handleCloseFileUpload() {
    if (['initializing', 'uploading', 'completing'].includes(fileUploadStage)) return
    setFileUploadOpen(false)
    setFileUploadDraft(createEmptyFileUploadDraft())
    setFileUploadStage('idle')
    setFileUploadError('')
    setFileUploadConflict(null)
    setFileUploadConflictTargetId('')
  }

  function handleFileUploadFieldChange(field, value) {
    setFileUploadDraft((current) => {
      const next = {
        ...current,
        [field]: value,
      }

      if (field === 'file' && value && !current.targetFileAssetId && !current.displayName) {
        next.displayName = value.name
      }

      return next
    })
    setFileUploadError('')
  }

  async function handleUploadFileAsset(targetFileAssetIdOverride, duplicateResolutionOverride = '') {
    if (['initializing', 'uploading', 'completing'].includes(fileUploadStage)) return

    const validationError = validateFileUploadDraft(fileUploadDraft)
    if (validationError) {
      setFileUploadError(validationError)
      return
    }

    if (appConfig.dataSource !== 'api') {
      setFileUploadError('localStorage 模式不支持真实文件上传，请切换 API 模式。')
      return
    }

    try {
      setFileUploadStage('initializing')
      setFileUploadError('')
      const uploadDraft = targetFileAssetIdOverride
        ? { ...fileUploadDraft, targetFileAssetId: targetFileAssetIdOverride, changeLog: '替换现有文件', duplicateResolution: '' }
        : { ...fileUploadDraft, duplicateResolution: duplicateResolutionOverride }
      const initiateResponse = await fileService.initializeUpload(normalizeFileUploadMetadata(uploadDraft))
      if (!initiateResponse.success) {
        setFileUploadError(initiateResponse.error ?? '上传初始化失败。')
        setFileUploadStage('failed')
        return
      }

      const sessionId = initiateResponse.data.uploadSessionId
      setFileUploadStage('uploading')
      const uploadResponse = await fileService.uploadFileContent(sessionId, fileUploadDraft.file)
      if (!uploadResponse.success) {
        setFileUploadError(uploadResponse.error ?? '文件内容上传失败。')
        setFileUploadStage('failed')
        return
      }

      setFileUploadStage('completing')
      const completeResponse = await fileService.completeFileUpload(sessionId)
      if (!completeResponse.success) {
        setFileUploadError(completeResponse.error ?? '上传完成确认失败。')
        setFileUploadStage('failed')
        return
      }

      const uploadedAsset = completeResponse.data.fileAsset
      const isNewVersionUpload = Boolean(uploadDraft.targetFileAssetId)
      setFileUploadStage('completed')
      setFileUploadOpen(false)
      setFileUploadDraft(createEmptyFileUploadDraft())

      if (isNewVersionUpload) {
        await reloadSelectedPackage('新版本已上传并设为当前版本。')
        setExpandedVersionFileId(uploadedAsset.id)
        await loadFileVersions(uploadedAsset)
        return
      }

      setPendingFileAssetToBind(uploadedAsset)
      setFileAssetBindingError('')
      setFileAssetSearch('')
      setFileAssetPage(1)
      setFileAssetSelectorOpen(true)
      setSelectedFileAssetId(uploadedAsset.id)
      setFileAssetResult((current) => ({
        ...current,
        page: 1,
        items: [
          uploadedAsset,
          ...current.items.filter((item) => item.id !== uploadedAsset.id),
        ],
        total: Math.max(current.total, current.items.length + 1),
      }))
      setMaintenanceNotice(duplicateResolutionOverride === 'CREATE_NEW'
        ? '文件已上传。已忽略同名文件冲突，请确认是否添加到当前知识包。'
        : '文件已上传完成，请在“添加已有文件”选择器中确认后绑定到当前知识包。')
    } catch (error) {
      if (error?.code === 'FILE_ASSET_NAME_CONFLICT' && Array.isArray(error.details?.[0]?.candidates)) {
        setFileUploadConflict({
          originalFilename: fileUploadDraft.file?.name ?? '',
          mimeType: fileUploadDraft.file?.type ?? '',
          size: fileUploadDraft.file?.size ?? 0,
          candidates: error.details[0].candidates,
        })
        setFileUploadConflictTargetId(error.details[0].candidates.length === 1
          ? error.details[0].candidates[0].fileAssetId
          : '')
        setFileUploadStage('idle')
        setFileUploadError('')
        return
      }
      setFileUploadStage('failed')
      const validationMessage = Array.isArray(error?.details)
        ? error.details.flatMap((detail) => detail?.messages ?? []).join('；')
        : ''
      setFileUploadError(validationMessage || error?.message || '文件上传失败，请稍后重试。')
    }
  }

  async function handleIgnoreFileUploadConflict() {
    if (['initializing', 'uploading', 'completing'].includes(fileUploadStage)) return
    setFileUploadConflict(null)
    setFileUploadConflictTargetId('')
    await handleUploadFileAsset('', 'CREATE_NEW')
  }

  async function handleReplaceFileUploadConflict() {
    if (!fileUploadConflictTargetId || ['initializing', 'uploading', 'completing'].includes(fileUploadStage)) return
    const fileAssetId = fileUploadConflictTargetId
    setFileUploadConflict(null)
    setFileUploadConflictTargetId('')
    await handleUploadFileAsset(fileAssetId)
  }

  async function handleDeleteFileAsset(asset) {
    if (fileAssetDeletingId) return
    const fileName = asset?.currentFileName || asset?.originalFilename || asset?.name || '未命名文件'
    const linked = linkedFileAssetIds.has(asset?.id) || Number(asset?.packageFileCount ?? 0) > 0
    const ok = await confirm({
      title: linked ? '文件资产无法删除' : '确认删除文件资产？',
      description: linked
        ? `该文件已被当前或其他知识包使用，请先解除关联后再删除。\n当前文件：${fileName}`
        : `确认删除文件资产“${fileName}”吗？删除后该文件将不再出现在已有文件资产列表中。\n类型：${asset?.extension || 'file'} / 版本：v${asset?.version ?? 1} / 大小：${formatDisplayFileSize(asset)}`,
      confirmText: linked ? '知道了' : '确认删除',
      cancelText: '取消',
      danger: !linked,
    })
    if (!ok || linked) return

    setFileAssetDeletingId(asset.id)
    try {
      const response = await fileService.deleteFileAsset(asset, asset.version)
      if (!response.success) {
        setFileAssetError(response.error ?? '文件资产删除失败，请稍后重试。')
        return
      }
      setFileAssetResult((current) => ({
        ...current,
        items: current.items.filter((item) => item.id !== asset.id),
        total: Math.max(0, current.total - 1),
      }))
      if (selectedFileAssetId === asset.id) setSelectedFileAssetId('')
      setMaintenanceNotice('文件资产已软删除。')
    } catch (error) {
      setFileAssetError(error?.message ?? '文件资产删除失败，请稍后重试。')
    } finally {
      setFileAssetDeletingId('')
    }
  }

  async function handleRemoveFile(fileId) {
    if (!(await ensureSelectedPackage())) return
    const targetFile = editingPackage.documents.find((document) => document.id === fileId)
    const ok = await confirm({
      title: '确认从知识包移除文件？',
      description: '该文件将从当前知识包移除，但不会代表真实文件资产或历史版本已被删除。\n此操作不可撤销。',
      confirmText: '移除文件',
      cancelText: '取消',
      danger: true,
    })
    if (!ok) return

    const response = await documentService.deleteKnowledgeFile(selectedPackageId, fileId, {
      version: targetFile?.version,
    })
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
      searchTitle: document.searchTitle ?? '',
      searchDescription: document.searchDescription ?? document.note ?? '',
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
      version: document.version ?? 1,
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
    setFileSaveError('')
  }

  async function handleMoveFile(fileId, direction) {
    if (!(await ensureSelectedPackage())) return
    const currentIndex = editingPackage.documents.findIndex((document) => document.id === fileId)
    const nextIndex = currentIndex + direction
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= editingPackage.documents.length) return

    const nextDocuments = [...editingPackage.documents]
    const [movedDocument] = nextDocuments.splice(currentIndex, 1)
    nextDocuments.splice(nextIndex, 0, movedDocument)
    const response = await documentService.reorderPackageFiles(selectedPackageId, nextDocuments)
    response.success
      ? refreshPackage(response, '包内文件顺序已保存。')
      : await showMessage(response.error ?? '文件排序保存失败，请稍后重试。')
  }

  async function loadFileVersions(document) {
    const fileAssetId = String(document?.fileAssetId ?? document?.id ?? '').trim()
    if (!fileAssetId) return

    setFileVersionLoadingAssetId(fileAssetId)
    setFileVersionError('')

    try {
      const response = await fileService.listFileVersions({ fileAssetId }, {
        page: 1,
        pageSize: 50,
        sortBy: 'versionNumber',
        sortOrder: 'desc',
      })

      if (!response.success) {
        setFileVersionError(response.error ?? '文件版本加载失败，请稍后重试。')
        return
      }

      setFileVersionsByAsset((current) => ({
        ...current,
        [fileAssetId]: response.data?.items ?? [],
      }))
    } catch (error) {
      setFileVersionError(error?.message ?? '文件版本加载失败，请稍后重试。')
    } finally {
      setFileVersionLoadingAssetId('')
    }
  }

  async function handleToggleFileVersions(document) {
    const fileAssetId = String(document?.fileAssetId ?? document?.id ?? '').trim()
    if (!fileAssetId) return

    if (expandedVersionFileId === fileAssetId) {
      setExpandedVersionFileId('')
      return
    }

    setExpandedVersionFileId(fileAssetId)
    await loadFileVersions(document)
  }

  async function handleSetCurrentFileVersion(document, fileVersion) {
    const response = await fileService.setCurrentFileVersion(fileVersion.id, fileVersion.version)

    if (!response.success) {
      await showMessage(response.error ?? '设置当前版本失败，请稍后重试。')
      return
    }

    await reloadSelectedPackage('当前文件版本已更新。')
    await loadFileVersions(document)
  }

  async function handleDownloadFileVersion(document, fileVersion) {
    const response = await fileService.downloadFileVersion(document, fileVersion)

    if (response?.success && response.data?.blob) {
      downloadBlobResponse(response.data, fileVersion.originalFilename ?? document.originalFilename ?? document.name ?? 'download')
      return
    }

    await showMessage(response?.error ?? '该历史版本当前无法下载。')
  }

  async function handlePreviewFileVersion(document, fileVersion) {
    if (!isPreviewSupported({ ...document, ...fileVersion })) {
      await showMessage('当前文件类型不在安全预览白名单内，请使用下载方式访问。')
      return
    }

    const previewKey = getFilePreviewKey(document, fileVersion)
    if (!previewKey || previewPendingRef.current.has(previewKey)) return
    previewPendingRef.current.add(previewKey)
    setPreviewPendingKey(previewKey)

    try {
      const response = await fileService.previewFileVersion(document, fileVersion)
      if (response?.success && response.data?.blob && previewBlobResponse(response.data)) return
      await showMessage('该文件暂时无法在线预览，请下载后查看。')
    } catch {
      await showMessage('该文件暂时无法在线预览，请下载后查看。')
    } finally {
      previewPendingRef.current.delete(previewKey)
      setPreviewPendingKey((current) => current === previewKey ? '' : current)
    }
  }

  async function handleDownloadFile(document) {
    const response = await fileService.downloadFileAsset(document)

    if (response?.success && response.data?.blob) {
      downloadBlobResponse(response.data, document.originalFilename ?? document.name ?? document.title ?? 'download')
      return
    }

    if (response?.success && response.data?.downloadUrl && handleOpenDocument(response.data.downloadUrl)) {
      return
    }

    await showMessage(response?.error ?? '该文件尚未配置访问链接，当前无法下载。')
  }

  async function handlePreviewFile(document) {
    if (!isPreviewSupported(document)) {
      await showMessage('当前文件类型不在安全预览白名单内，请使用下载方式访问。')
      return
    }

    const previewKey = getFilePreviewKey(document)
    if (!previewKey || previewPendingRef.current.has(previewKey)) return
    previewPendingRef.current.add(previewKey)
    setPreviewPendingKey(previewKey)

    try {
      const response = await fileService.previewFileAsset(document)
      if (response?.success && response.data?.blob && previewBlobResponse(response.data)) return

      if (response?.success && response.data?.previewUrl && handleOpenDocument(response.data.previewUrl)) return
      await showMessage('该文件暂时无法在线预览，请下载后查看。')
    } catch {
      await showMessage('该文件暂时无法在线预览，请下载后查看。')
    } finally {
      previewPendingRef.current.delete(previewKey)
      setPreviewPendingKey((current) => current === previewKey ? '' : current)
    }
  }

  function canPreviewFile(document) {
    return isPreviewSupported(document) && document.storageStatus !== 'metadata-only'
  }

  function canDownloadFile(document) {
    return document.storageStatus !== 'metadata-only' || Boolean(document.url || document.downloadUrl)
  }

  function createPackageFileDraftFromAsset(asset) {
    const name = asset.name ?? asset.originalFilename ?? '未命名文件资产'

    return {
      fileAssetId: asset.id,
      title: name,
      name,
      displayName: name,
      originalFilename: asset.originalFilename ?? name,
      format: asset.extension ?? asset.format ?? 'file',
      extension: asset.extension ?? asset.format ?? '',
      mimeType: asset.mimeType ?? '',
      size: asset.size ?? asset.fileSize ?? 0,
      fileSize: asset.fileSize ?? asset.size ?? 0,
      description: asset.description ?? '',
      owner: asset.owner ?? '',
      updatedAt: asset.updatedAt?.slice?.(0, 10) ?? new Date().toISOString().slice(0, 10),
      status: 'active',
      sortOrder: editingPackage.documents.length,
    }
  }

  function getProductBadges(product) {
    const ips = ipsById.get(product.ipsId)
    return [ips?.name, product.categoryName || product.groupName, ...(product.tags ?? [])].filter(Boolean)
  }

  async function handleResetDemoData() {
    const ok = await confirm({
      title: '确认重置演示数据？',
      description: appConfig.dataSource === 'api'
        ? '仅恢复项目预定义的演示知识包及必要关联，不会删除或覆盖用户自行创建的数据。'
        : '将恢复当前浏览器中的默认演示知识包。',
      confirmText: '重置',
      cancelText: '取消',
      danger: true,
    })
    if (!ok) return

    if (demoResetLoading) return
    setDemoResetLoading(true)
    setMaintenanceNotice('')
    try {
      const result = await onResetKnowledgePacks()
      setMaintenanceNotice(appConfig.dataSource === 'api'
        ? `演示知识包恢复完成：恢复 ${result.summary.restoredCount} 条，新建 ${result.summary.createdCount} 条，原本存在 ${result.summary.existingCount} 条。`
        : '演示数据已重置。')
      handleReturnToPackageList()
    } catch (error) {
      await showMessage(error?.message || '演示知识包恢复失败，请稍后重试。')
    } finally {
      setDemoResetLoading(false)
    }
  }

  return {
    activeAdminTab,
    availableWorkflowTasks,
    currentScene,
    currentWorkflowStage,
    currentWorkflowTask,
    editingFileId,
    editingPackage,
    expandedVersionFileId,
    fileDraft,
    fileSaveLoading,
    fileSaveError,
    fileAssetError,
    fileAssetLoading,
    fileAssetPage,
    fileAssetResult,
    fileAssetSearch,
    fileAssetSelectorOpen,
    fileAssetBindingError,
    fileAssetBindingLoading,
    pendingFileAssetToBind,
    fileAssetDeletingId,
    fileUploadConflict,
    fileUploadConflictTargetId,
    fileUploadDraft,
    fileUploadError,
    fileUploadOpen,
    fileUploadStage,
    fileVersionError,
    fileVersionLoadingAssetId,
    fileVersionsByAsset,
    previewPendingKey,
    filteredPackages,
    filteredProducts,
    getProductBadges,
    handleAddFile,
    handleCreatePackageDraft,
    handleCreateProduct,
    handleOpenProductForm,
    handleCloseProductForm,
    handleDeletePackage,
    handleEditFile,
    handleDownloadFile,
    handleFormSceneChange,
    handleFormWorkflowStageChange,
    handleCloseFileAssetSelector,
    handleCloseFileMetadata,
    handleConfirmFileAssetSelection,
    handleFileAssetSearchChange,
    handleFileUploadFieldChange,
    handleIpsChange,
    handleLocalFileSelect,
    handleMoveFile,
    handlePreviewFile,
    handlePreviewFileVersion,
    handleOpenFileAssetSelector,
    handleOpenFileUpload,
    handleOpenPackage,
    handlePackageSubmit,
    handleProductSelect,
    handleRemoveFile,
    handleResetDemoData,
    demoResetLoading,
    handleReturnToPackageList,
    handleSetCurrentFileVersion,
    handleToggleFileVersions,
    handleCloseFileUpload,
    handleDownloadFileVersion,
    handleUploadFileAsset,
    handleDeleteFileAsset,
    handleIgnoreFileUploadConflict,
    handleReplaceFileUploadConflict,
    setFileUploadConflictTargetId,
    isPackageSaved,
    maintenanceMode,
    maintenanceNotice,
    packageSearch,
    productForm,
    productCreateLoading,
    productCreateError,
    productFormOpen,
    productSearch,
    selectedIps,
    selectedFileAssetId,
    canDownloadFile,
    canPreviewFile,
    selectedPackage,
    selectedPackageId,
    selectedProduct,
    setActiveAdminTab,
    setEditingFileId,
    setFileDraft,
    setFileAssetPage,
    setSelectedFileAssetId,
    setPackageSearch,
    setProductForm,
    setProductFormOpen,
    setProductSearch,
    updateField,
    updateFileField,
    updateProductFormField,
  }
}
