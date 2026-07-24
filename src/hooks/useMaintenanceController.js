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

import { useEffect, useMemo, useState } from 'react'
import { documentService } from '../services/documentService.js'
import { appConfig } from '../config/appConfig.js'
import { fileService } from '../services/fileService.js'
import { knowledgePackageDetailService } from '../services/knowledgePackageDetailService.js'
import { createId } from '../mappers/fileMapper.js'
import { inferFileSource } from '../utils/fileUtils.js'
import { buildMaintenancePackageForm, reloadKnowledgePackageDetail } from './maintenanceReloadUtils.js'
import {
  downloadBlobResponse,
  handleOpenDocument,
  isPreviewSupported,
  previewBlobResponse,
} from '../utils/documentViewUtils.js'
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

function createEmptyFileAssetCreateDraft() {
  return {
    name: '',
    originalFilename: '',
    extension: '',
    mimeType: '',
    size: '0',
    owner: '制造解决方案组',
    description: '',
    status: 'ACTIVE',
    isEnabled: true,
  }
}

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

function validateFileAssetCreateDraft(draft) {
  const requiredFields = [
    ['name', '请填写文件显示名称。'],
    ['originalFilename', '请填写原始文件名。'],
    ['extension', '请填写文件扩展名。'],
    ['mimeType', '请填写 MIME 类型。'],
    ['owner', '请填写负责人。'],
  ]

  for (const [field, message] of requiredFields) {
    if (!String(draft[field] ?? '').trim()) return message
  }

  const extension = normalizeExtension(draft.extension)
  if (!/^[a-z0-9]{1,32}$/.test(extension)) {
    return '扩展名只能包含 1-32 位字母或数字，不需要填写点号。'
  }

  const size = Number(draft.size)
  if (!Number.isFinite(size) || size < 0 || size > 2147483647) {
    return '文件大小必须是 0 到 2147483647 之间的数字。'
  }

  if (String(draft.name).trim().length > 160) return '文件显示名称不能超过 160 个字符。'
  if (String(draft.originalFilename).trim().length > 255) return '原始文件名不能超过 255 个字符。'
  if (String(draft.mimeType).trim().length > 120) return 'MIME 类型不能超过 120 个字符。'
  if (String(draft.owner).trim().length > 120) return '负责人不能超过 120 个字符。'
  if (String(draft.description ?? '').trim().length > 1000) return '文件说明不能超过 1000 个字符。'

  return ''
}

function normalizeFileAssetCreatePayload(draft) {
  const extension = normalizeExtension(draft.extension)

  return {
    name: String(draft.name ?? '').trim(),
    originalFilename: String(draft.originalFilename ?? '').trim(),
    extension,
    mimeType: String(draft.mimeType ?? inferMimeTypeFromExtension(extension)).trim(),
    size: Number(draft.size) || 0,
    owner: String(draft.owner ?? '').trim(),
    description: String(draft.description ?? '').trim(),
    status: String(draft.status ?? 'ACTIVE').trim().toUpperCase(),
    isEnabled: Boolean(draft.isEnabled),
  }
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
  const [packageSearch, setPackageSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [productFormOpen, setProductFormOpen] = useState(false)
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
  const [fileAssetCreateOpen, setFileAssetCreateOpen] = useState(false)
  const [fileAssetCreateDraft, setFileAssetCreateDraft] = useState(() => createEmptyFileAssetCreateDraft())
  const [fileAssetCreateLoading, setFileAssetCreateLoading] = useState(false)
  const [fileAssetCreateError, setFileAssetCreateError] = useState('')
  const [fileAssetBindingError, setFileAssetBindingError] = useState('')
  const [pendingFileAssetToBind, setPendingFileAssetToBind] = useState(null)
  const [fileUploadOpen, setFileUploadOpen] = useState(false)
  const [fileUploadDraft, setFileUploadDraft] = useState(() => createEmptyFileUploadDraft())
  const [fileUploadStage, setFileUploadStage] = useState('idle')
  const [fileUploadError, setFileUploadError] = useState('')
  const [expandedVersionFileId, setExpandedVersionFileId] = useState('')
  const [fileVersionsByAsset, setFileVersionsByAsset] = useState({})
  const [fileVersionLoadingAssetId, setFileVersionLoadingAssetId] = useState('')
  const [fileVersionError, setFileVersionError] = useState('')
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
    setFileAssetCreateOpen(false)
    setFileAssetCreateDraft(createEmptyFileAssetCreateDraft())
    setFileAssetCreateError('')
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
    setFileAssetCreateOpen(false)
    setFileAssetCreateDraft(createEmptyFileAssetCreateDraft())
    setFileAssetCreateError('')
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
    if (appConfig.dataSource === 'api' && !String(fileDraft.fileAssetId ?? '').trim()) {
      await showMessage('请使用“添加已有文件”选择数据库中的文件资产。')
      return
    }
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
    setFileAssetSelectorOpen(false)
    setFileAssetCreateOpen(false)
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
  }

  function handleOpenFileAssetCreate() {
    setFileAssetCreateDraft((current) => ({
      ...createEmptyFileAssetCreateDraft(),
      owner: current.owner || editingPackage.owner || '制造解决方案组',
    }))
    setFileAssetCreateError('')
    setFileAssetCreateOpen(true)
  }

  function handleCloseFileAssetCreate() {
    if (fileAssetCreateLoading) return
    setFileAssetCreateOpen(false)
    setFileAssetCreateError('')
    setFileAssetCreateDraft(createEmptyFileAssetCreateDraft())
  }

  function handleFileAssetCreateFieldChange(field, value) {
    setFileAssetCreateDraft((current) => {
      const next = {
        ...current,
        [field]: value,
      }

      if (field === 'originalFilename' && !current.extension) {
        const extension = inferExtensionFromFilename(value)
        if (extension) {
          next.extension = extension
          next.mimeType = current.mimeType || inferMimeTypeFromExtension(extension)
        }
      }

      if (field === 'extension') {
        const extension = normalizeExtension(value)
        next.extension = extension
        next.mimeType = current.mimeType && current.mimeType !== inferMimeTypeFromExtension(current.extension)
          ? current.mimeType
          : inferMimeTypeFromExtension(extension)
      }

      return next
    })
    setFileAssetCreateError('')
  }

  async function handleCreateFileAsset() {
    if (fileAssetCreateLoading) return

    const validationError = validateFileAssetCreateDraft(fileAssetCreateDraft)
    if (validationError) {
      setFileAssetCreateError(validationError)
      return
    }

    setFileAssetCreateLoading(true)
    setFileAssetCreateError('')

    try {
      const response = await fileService.createFileAsset(normalizeFileAssetCreatePayload(fileAssetCreateDraft))
      if (!response.success) {
        setFileAssetCreateError(response.error ?? '文件资产创建失败，请稍后重试。')
        return
      }

      const createdAsset = response.data
      setFileAssetCreateOpen(false)
      setFileAssetCreateDraft(createEmptyFileAssetCreateDraft())
      setFileAssetSearch('')
      setFileAssetPage(1)
      setSelectedFileAssetId(createdAsset.id)
      setFileAssetResult((current) => ({
        ...current,
        page: 1,
        items: [
          createdAsset,
          ...current.items.filter((item) => item.id !== createdAsset.id),
        ],
        total: Math.max(current.total, current.items.length + 1),
      }))
      setMaintenanceNotice('文件资产已创建，请确认后添加到当前知识包。')
    } catch (error) {
      setFileAssetCreateError(error?.message ?? '文件资产创建失败，请稍后重试。')
    } finally {
      setFileAssetCreateLoading(false)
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
      targetFileName: targetDocument?.title ?? targetDocument?.name ?? '',
      targetCurrentVersion: targetDocument?.currentVersion?.versionNumber ?? targetDocument?.versionNumber ?? '',
      targetFileType: targetDocument?.format ?? targetDocument?.extension ?? '',
      targetUpdatedAt: targetDocument?.updatedAt ?? '',
      displayName: targetDocument?.title ?? targetDocument?.name ?? '',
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
  }

  function handleFileUploadFieldChange(field, value) {
    setFileUploadDraft((current) => {
      const next = {
        ...current,
        [field]: value,
      }

      if (field === 'file' && value && !current.displayName) {
        next.displayName = value.name
      }

      return next
    })
    setFileUploadError('')
  }

  async function handleUploadFileAsset() {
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
      const initiateResponse = await fileService.initializeUpload(normalizeFileUploadMetadata(fileUploadDraft))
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
      const isNewVersionUpload = Boolean(fileUploadDraft.targetFileAssetId)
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
      setMaintenanceNotice('文件已上传完成，请在“添加已有文件”选择器中确认后绑定到当前知识包。')
    } catch (error) {
      setFileUploadStage('failed')
      setFileUploadError(error?.message ?? '文件上传失败，请稍后重试。')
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

    const response = await fileService.previewFileVersion(document, fileVersion)

    if (response?.success && response.data?.blob && previewBlobResponse(response.data)) {
      return
    }

    await showMessage(response?.error ?? '该历史版本当前无法在线预览。')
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

    const response = await fileService.previewFileAsset(document)

    if (response?.success && response.data?.blob && previewBlobResponse(response.data)) {
      return
    }

    if (response?.success && response.data?.previewUrl && handleOpenDocument(response.data.previewUrl)) {
      return
    }

    await showMessage(response?.error ?? '该文件内容尚未上传到服务器，当前无法在线预览。')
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
    fileAssetError,
    fileAssetLoading,
    fileAssetPage,
    fileAssetResult,
    fileAssetSearch,
    fileAssetSelectorOpen,
    fileAssetBindingError,
    pendingFileAssetToBind,
    fileAssetCreateDraft,
    fileAssetCreateError,
    fileAssetCreateLoading,
    fileAssetCreateOpen,
    fileUploadDraft,
    fileUploadError,
    fileUploadOpen,
    fileUploadStage,
    fileVersionError,
    fileVersionLoadingAssetId,
    fileVersionsByAsset,
    filteredPackages,
    filteredProducts,
    getProductBadges,
    handleAddFile,
    handleCreatePackageDraft,
    handleCreateProduct,
    handleDeletePackage,
    handleEditFile,
    handleDownloadFile,
    handleFormSceneChange,
    handleFormWorkflowStageChange,
    handleCloseFileAssetSelector,
    handleConfirmFileAssetSelection,
    handleCloseFileAssetCreate,
    handleCreateFileAsset,
    handleFileAssetCreateFieldChange,
    handleFileAssetSearchChange,
    handleFileUploadFieldChange,
    handleIpsChange,
    handleLocalFileSelect,
    handleMoveFile,
    handlePreviewFile,
    handlePreviewFileVersion,
    handleOpenFileAssetCreate,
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
    isPackageSaved,
    maintenanceMode,
    maintenanceNotice,
    packageSearch,
    productForm,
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
