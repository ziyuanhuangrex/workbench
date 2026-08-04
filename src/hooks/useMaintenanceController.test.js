import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { reloadKnowledgePackageDetail } from './maintenanceReloadUtils.js'

test('product creation is single-flight and selects the real returned product', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')
  const handler = source.match(/async function handleCreateProduct\(\) \{[\s\S]*?\n  \}/)?.[0] ?? ''
  assert.match(handler, /productCreatePendingRef\.current/)
  assert.match(handler, /await documentService\.createProduct\(productForm\)/)
  assert.match(handler, /response\.data/)
  assert.match(handler, /maintenanceApiService\.getProducts\(\)/)
  assert.match(handler, /productId: createdProduct\.id/)
  assert.match(handler, /setProductFormOpen\(false\)/)
  assert.match(handler, /getProductCreateErrorFeedback\(error\)/)
})

test('switching product IPS clears an invalid primary attribute', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')
  assert.match(source, /\? \{ \.\.\.current, ipsId: value, categoryName: '' \}/)
})

test('product dialog open and close lifecycle clears stale validation feedback', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')
  const openHandler = source.match(/function handleOpenProductForm\([\s\S]*?\n  \}/)?.[0] ?? ''
  const closeHandler = source.match(/function handleCloseProductForm\([\s\S]*?\n  \}/)?.[0] ?? ''
  assert.match(openHandler, /setProductCreateError\(null\)/)
  assert.match(openHandler, /setProductFormOpen\(true\)/)
  assert.match(closeHandler, /setProductCreateError\(null\)/)
  assert.match(closeHandler, /setProductFormOpen\(false\)/)
})

test('useMaintenanceController keeps new uploads pending until explicit PackageFile binding', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')

  assert.match(source, /pendingFileAssetToBind/)
  assert.match(source, /setFileAssetSelectorOpen\(true\)/)
  assert.match(source, /setSelectedFileAssetId\(uploadedAsset\.id\)/)
  assert.match(source, /请在“添加已有文件”选择器中确认后绑定到当前知识包/)
  assert.match(source, /documentService\.addFilesToKnowledgePack\(selectedPackageId, \[createPackageFileDraftFromAsset\(selectedAsset\)\]\)/)
  assert.match(source, /setFileAssetBindingError\(errorMessage\)/)
  assert.match(source, /setPendingFileAssetToBind\(selectedAsset\)/)
  assert.doesNotMatch(source, /文件上传完成，并已加入当前知识包/)
})

test('useMaintenanceController keeps PackageFile binding single-submit, retryable and non-destructive on cancel', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')
  const confirmHandler = source.match(/async function handleConfirmFileAssetSelection\(\) \{[\s\S]*?\n  \}/)?.[0] ?? ''
  const closeHandler = source.match(/function handleCloseFileAssetSelector\(\) \{[\s\S]*?\n  \}/)?.[0] ?? ''

  assert.match(confirmHandler, /if \(fileAssetBindingLoading\) return/)
  assert.equal(confirmHandler.match(/documentService\.addFilesToKnowledgePack/g)?.length, 1)
  assert.match(confirmHandler, /linkedFileAssetIds\.has\(selectedAsset\.id\)/)
  assert.match(confirmHandler, /setFileAssetBindingError\(error\?\.message/)
  assert.match(confirmHandler, /setPendingFileAssetToBind\(selectedAsset\)/)
  assert.doesNotMatch(closeHandler, /delete|remove|FileVersion|fileService|documentService/)
})

test('useMaintenanceController no longer exposes metadata-only FileAsset creation UI state', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')

  assert.doesNotMatch(source, /fileAssetCreate|handleCreateFileAsset|handleOpenFileAssetCreate/)
  assert.match(source, /fileService\.initializeUpload/)
  assert.match(source, /fileService\.completeFileUpload/)
})

test('useMaintenanceController still uploads a new version without opening PackageFile binding flow', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')

  assert.match(source, /const isNewVersionUpload = Boolean\(uploadDraft\.targetFileAssetId\)/)
  assert.match(source, /新版本已上传并设为当前版本/)
  assert.match(source, /await loadFileVersions\(uploadedAsset\)/)
})

test('Office preview is FileVersion-scoped, single-flight and degrades to download guidance', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')

  assert.match(source, /previewPendingRef\.current\.has\(previewKey\)/)
  assert.match(source, /getFilePreviewKey\(document, fileVersion\)/)
  assert.match(source, /getFilePreviewKey\(document\)/)
  assert.match(source, /setPreviewPendingKey\(previewKey\)/)
  assert.match(source, /该文件暂时无法在线预览，请下载后查看。/)
  assert.match(source, /finally/)
})

test('duplicate CREATE_NEW remains explicit and returns to the Stage 61A binding flow', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')
  const ignoreHandler = source.match(/async function handleIgnoreFileUploadConflict\(\) \{[\s\S]*?\n  \}/)?.[0] ?? ''

  assert.match(ignoreHandler, /handleUploadFileAsset\('', 'CREATE_NEW'\)/)
  assert.doesNotMatch(ignoreHandler, /setFileUploadOpen\(false\)/)
  assert.match(source, /duplicateResolution: duplicateResolutionOverride/)
  assert.match(source, /已忽略同名文件冲突，请确认是否添加到当前知识包/)
  assert.match(source, /setSelectedFileAssetId\(uploadedAsset\.id\)/)
})

test('useMaintenanceController reloads selected package from direct detail service contract', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')
  const snippet = source.match(/async function reloadSelectedPackage\(notice\) \{[\s\S]*?\n  \}/)?.[0] ?? ''

  assert.match(snippet, /return reloadKnowledgePackageDetail\(/)
  assert.match(snippet, /getKnowledgePackageDetail: knowledgePackageDetailService\.getKnowledgePackageDetail/)
  assert.match(snippet, /showMessage/)
  assert.doesNotMatch(snippet, /response\.success/)
  assert.doesNotMatch(snippet, /response\.error/)
})

test('demo reset uses truthful API result, protects user data copy, loading guard and failure path', () => {
  const source = readFileSync(new URL('./useMaintenanceController.js', import.meta.url), 'utf8')
  assert.match(source, /仅恢复项目预定义的演示知识包及必要关联，不会删除或覆盖用户自行创建的数据/)
  assert.equal(source.includes('if (demoResetLoading) return'), true)
  assert.match(source, /await onResetKnowledgePacks()/)
  assert.match(source, /result.summary.restoredCount/)
  assert.equal(source.includes('catch (error)'), true)
  assert.doesNotMatch(source, /onPackagesChange([])/)
})

test('reloadKnowledgePackageDetail hydrates direct detail object and updates editing package', async () => {
  const detail = {
    id: 'pkg-1',
    code: 'PKG-1',
    name: '知识包',
    owner: '解决方案组',
    status: 'PUBLISHED',
    isEnabled: true,
    businessSceneId: 'scene-1',
    productId: 'product-1',
    businessStageId: 'stage-1',
    materialTypeId: 'material-1',
    packageFiles: [],
  }
  const updates = []
  let editingPackage = null
  let notice = ''

  const result = await reloadKnowledgePackageDetail({
    selectedPackageId: 'pkg-1',
    scenes: [{ id: 'scene-1', name: '场景' }],
    ipsItems: [{ id: 'ips-1', name: 'IPS' }],
    products: [{ id: 'product-1', name: '产品' }],
    workflowStages: [{ id: 'stage-1', name: '阶段' }],
    workflowTasks: [],
    getKnowledgePackageDetail: async (id) => {
      assert.equal(id, 'pkg-1')
      return detail
    },
    onPackagesChange: (updater) => updates.push(updater([{ id: 'pkg-1', name: '旧知识包' }])),
    setEditingPackage: (value) => { editingPackage = value },
    setMaintenanceNotice: (value) => { notice = value },
    showMessage: async () => { throw new Error('showMessage should not be called') },
    notice: '当前文件版本已更新。',
  })

  assert.equal(result.id, 'pkg-1')
  assert.equal(updates[0][0].name, '知识包')
  assert.equal(editingPackage.name, '知识包')
  assert.equal(notice, '当前文件版本已更新。')
})

test('reloadKnowledgePackageDetail reports refresh failures without response envelope assumptions', async () => {
  let message = ''
  const result = await reloadKnowledgePackageDetail({
    selectedPackageId: 'pkg-1',
    scenes: [],
    ipsItems: [],
    products: [],
    workflowStages: [],
    workflowTasks: [],
    getKnowledgePackageDetail: async () => { throw new Error('detail unavailable') },
    onPackagesChange: () => { throw new Error('onPackagesChange should not be called') },
    setEditingPackage: () => { throw new Error('setEditingPackage should not be called') },
    setMaintenanceNotice: () => { throw new Error('setMaintenanceNotice should not be called') },
    showMessage: async (value) => { message = value },
    notice: 'ignored',
  })

  assert.equal(result, null)
  assert.equal(message, 'detail unavailable')
})
