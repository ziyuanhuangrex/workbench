/**
 * ------------------------------------------------------------------
 * File Name   : main.jsx
 * Module      : 应用入口
 * Description : 启动 React 工作台，并管理跨页面共享状态。
 * Responsibilities :
 *   - 初始化 React 应用和 ErrorBoundary。
 *   - 管理知识检索、资料维护和 AI 助手的全局状态。
 *   - 连接页面组件与 documentService、searchService。
 *
 * Dependencies :
 *   - React
 *   - react-dom/client
 *   - documentService
 *   - searchService
 *   - WorkbenchPage
 *   - MaintenancePage
 *   - TopHeader
 *   - FloatingAssistant
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import AuthProvider from './auth/AuthProvider.jsx'
import { AUTH_STATUS, useAuth } from './auth/AuthContext.jsx'
import { getExpiredSessionViewState } from './auth/sessionScopedState.js'
import FloatingAssistant from './components/assistant/FloatingAssistant.jsx'
import ErrorBoundary from './components/layout/ErrorBoundary.jsx'
import TopHeader from './components/layout/TopHeader.jsx'
import { appConfig } from './config/appConfig.js'
import { ConfirmDialogProvider, useConfirmDialog } from './hooks/useConfirmDialog.js'
import MaintenancePage from './pages/MaintenancePage.jsx'
import WorkbenchPage from './pages/WorkbenchPage.jsx'
import { documentService } from './services/documentService.js'
import { knowledgePackageDetailService } from './services/knowledgePackageDetailService.js'
import { maintenanceApiService } from './services/maintenanceApiService.js'
import { fileService } from './services/fileService.js'
import { searchService } from './services/searchService.js'
import {
  downloadBlobResponse,
  getFilePreviewKey,
  handleOpenDocument,
  isPreviewSupported,
  previewBlobResponse,
} from './utils/documentViewUtils.js'
import { addRecentUsage, clearRecentUsage, getRecentUsage } from './utils/recentUsage.js'
import { favoriteService } from './services/favoriteService.js'
import { recentUsageService } from './services/recentUsageService.js'
import { createRecentFileItem, createRecentPackageItem } from './utils/recentUsageUtils.js'
import {
  createSearchNavigationIntent,
} from './utils/searchResultNavigation.js'
import './styles.css'

const initialWorkbenchData = loadInitialWorkbenchData()
const SEARCH_PAGE_SIZE = 20

function loadInitialWorkbenchData() {
  try {
    return {
      workScenes: documentService.getScenes(),
      productCategories: documentService.getProductTree(),
      ipsItems: documentService.getIps(),
      workflowStages: documentService.getWorkflowStages(),
      workflowTasks: documentService.getWorkflowTasks(),
      error: null,
    }
  } catch (error) {
    return {
      workScenes: [],
      productCategories: [],
      ipsItems: [],
      workflowStages: [],
      workflowTasks: [],
      error,
    }
  }
}

function App() {
  const auth = useAuth()
  const confirm = useConfirmDialog()
  const [dataError, setDataError] = useState(initialWorkbenchData.error)
  const [activePage, setActivePage] = useState('workbench')
  const [activeScene, setActiveScene] = useState(null)
  const [activeIps, setActiveIps] = useState(null)
  const [activeProduct, setActiveProduct] = useState(null)
  const [activeWorkflowStage, setActiveWorkflowStage] = useState(null)
  const [activeWorkflowTask, setActiveWorkflowTask] = useState(null)
  const [workScenes, setWorkScenes] = useState(initialWorkbenchData.workScenes)
  const [productCategories, setProductCategories] = useState(initialWorkbenchData.productCategories)
  const [ipsItems, setIpsItems] = useState(initialWorkbenchData.ipsItems)
  const [workflowStages, setWorkflowStages] = useState(initialWorkbenchData.workflowStages)
  const [workflowTasks, setWorkflowTasks] = useState(initialWorkbenchData.workflowTasks)
  const [managedPackages, setManagedPackages] = useState(() => {
    try {
      return documentService.getKnowledgePackages({ status: null })
    } catch {
      return []
    }
  })
  const [products, setProducts] = useState(() => {
    try {
      return documentService.getProducts()
    } catch {
      return []
    }
  })
  const [productDataStatus, setProductDataStatus] = useState(() => appConfig.dataSource === 'api' ? 'loading' : 'ready')
  const [recentUsage, setRecentUsage] = useState(() => getRecentUsage())
  const [favorites, setFavorites] = useState([])
  const [favoritePendingIds, setFavoritePendingIds] = useState([])
  const [previewPendingIds, setPreviewPendingIds] = useState([])
  const previewPendingRef = useRef(new Set())
  const [focusedPackageId, setFocusedPackageId] = useState(null)
  const [query, setQuery] = useState('')
  const [searchPage, setSearchPage] = useState(1)
  const [searchReloadKey, setSearchReloadKey] = useState(0)
  const [submittedSearchNavigation, setSubmittedSearchNavigation] = useState(null)
  const searchRequestSeq = useRef(0)
  const searchSubmitSeq = useRef(0)
  const [searchState, setSearchState] = useState({
    status: 'idle',
    items: [],
    error: null,
    pagination: {
      page: 1,
      pageSize: SEARCH_PAGE_SIZE,
      total: 0,
      totalPages: 0,
    },
  })
  const [aiOpen, setAiOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', text: '你好，我是制造解决方案组 AI 助手。' },
  ])

  useEffect(() => {
    return documentService.subscribeKnowledgePacks(() => {
      try {
        setManagedPackages(documentService.getKnowledgePackages({ status: null }))
        setDataError(null)
      } catch (error) {
        setDataError(error)
      }
    })
  }, [])

  useEffect(() => {
    if (appConfig.dataSource === 'api' && auth.status !== AUTH_STATUS.AUTHENTICATED) {
      setFavorites([])
      setRecentUsage([])
      setFavoritePendingIds([])
      return undefined
    }

    let active = true
    Promise.all([favoriteService.list(), recentUsageService.list()])
      .then(([nextFavorites, nextRecentUsage]) => {
        if (!active) return
        setFavorites(nextFavorites)
        setRecentUsage(nextRecentUsage)
      })
      .catch(() => {
        if (appConfig.dataSource !== 'api') setRecentUsage(getRecentUsage())
      })
    return () => { active = false }
  }, [auth.currentUser?.id])

  useEffect(() => {
    if (appConfig.dataSource !== 'api' || auth.status !== AUTH_STATUS.UNAUTHORIZED) return
    const cleared = getExpiredSessionViewState()
    searchRequestSeq.current += 1
    setActivePage(cleared.activePage)
    setFavorites(cleared.favorites)
    setRecentUsage(cleared.recentUsage)
    setFavoritePendingIds(cleared.favoritePendingIds)
    setFocusedPackageId(cleared.focusedPackageId)
    setManagedPackages(cleared.managedPackages)
    setSearchState(cleared.searchState)
  }, [auth.status])

  useEffect(() => {
    if (appConfig.dataSource !== 'api' || auth.status !== AUTH_STATUS.AUTHENTICATED) return

    let cancelled = false
    setProductDataStatus('loading')

    void maintenanceApiService
      .getMaintenanceDictionaries()
      .then(async (dictionaries) => {
        if (cancelled) return
        setWorkScenes(dictionaries.scenes)
        setProductCategories(dictionaries.productCategories)
        setIpsItems(dictionaries.ipsItems)
        setWorkflowStages(dictionaries.workflowStages)
        setWorkflowTasks(dictionaries.workflowTasks)
        setProducts(dictionaries.products)
        setProductDataStatus('ready')
        const apiPackages = await maintenanceApiService.getKnowledgePackages(dictionaries)
        if (cancelled) return
        setManagedPackages(apiPackages)
        setDataError(null)
      })
      .catch((error) => {
        if (cancelled) return
        setDataError(error)
        setProductDataStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [auth.status, auth.currentUser?.id])

  const visibleProducts = useMemo(() => {
    if (!activeIps) return products
    return products.filter((product) => product.ipsId === activeIps.id)
  }, [activeIps, products])
  const totalProductCount = products.length

  const activeFilters = useMemo(
    () => ({
      sceneId: activeScene?.id,
      ipsId: activeIps?.id,
      productId: activeProduct?.id,
      workflowStageId: activeWorkflowStage?.id,
      workflowTaskId: activeWorkflowTask?.id,
      query,
      status: 'active',
    }),
    [activeScene, activeIps, activeProduct, activeWorkflowStage, activeWorkflowTask, query],
  )

  const hasAnyFilter = [
    activeScene,
    activeIps,
    activeProduct,
    activeWorkflowStage,
    activeWorkflowTask,
    query.trim(),
  ].some(Boolean)

  const resultState = useMemo(() => {
    if (dataError) return { items: [], error: dataError }

    return {
      items: searchState.items,
      error: searchState.error,
    }
  }, [dataError, searchState])

  const activeResults = resultState.items
  const currentDataError = dataError
  useEffect(() => {
    setSearchPage(1)
  }, [activeScene, activeIps, activeProduct, activeWorkflowStage, activeWorkflowTask, query])

  useEffect(() => {
    if (searchService.isApiMode() && auth.status !== AUTH_STATUS.AUTHENTICATED) {
      setSearchState((current) => ({
        ...current,
        status: auth.status === AUTH_STATUS.FORBIDDEN ? 'forbidden' : auth.status,
        items: [],
        error: auth.error,
        pagination: {
          page: 1,
          pageSize: SEARCH_PAGE_SIZE,
          total: 0,
          totalPages: 0,
        },
      }))
      return
    }

    const requestSeq = searchRequestSeq.current + 1
    searchRequestSeq.current = requestSeq

    setSearchState((current) => ({
      ...current,
      status: 'loading',
      error: null,
    }))

    void searchService
      .searchKnowledgePackages(activeFilters, {
        page: searchPage,
        pageSize: SEARCH_PAGE_SIZE,
      })
      .then((result) => {
        if (searchRequestSeq.current !== requestSeq) return
        const nextStatus = result.items.length > 0 ? 'success' : 'empty'
        setSearchState({
          status: nextStatus,
          items: result.items,
          error: null,
          pagination: result.pagination,
        })
      })
      .catch((error) => {
        if (searchRequestSeq.current !== requestSeq) return
        setSearchState({
          status: getSearchStatusFromError(error),
          items: [],
          error,
          pagination: {
            page: searchPage,
            pageSize: SEARCH_PAGE_SIZE,
            total: 0,
            totalPages: 0,
          },
        })
      })
  }, [
    activeFilters,
    auth.error,
    auth.status,
    auth.currentUser?.id,
    managedPackages,
    searchPage,
    searchReloadKey,
    submittedSearchNavigation,
  ])

  function handleQueryChange(nextQuery) {
    setSubmittedSearchNavigation(null)
    setQuery(nextQuery)
  }

  function handleSearchSubmit() {
    const token = searchSubmitSeq.current + 1
    searchSubmitSeq.current = token
    searchRequestSeq.current += 1
    const navigationIntent = createSearchNavigationIntent({
      keyword: query,
      hasStructuredFilters: Boolean(
        activeScene
        || activeIps
        || activeProduct
        || activeWorkflowStage
        || activeWorkflowTask,
      ),
      token,
    })
    if (!query.trim()) return
    setSearchPage(1)
    if (navigationIntent) {
      setSubmittedSearchNavigation(navigationIntent)
    } else {
      setSearchReloadKey((current) => current + 1)
    }
  }

  function handleClearQuery() {
    setSubmittedSearchNavigation(null)
    setQuery('')
  }

  function handleSceneClick(scene) {
    setActiveScene((current) => (current?.id === scene.id ? null : scene))
    setActiveWorkflowStage(null)
    setActiveWorkflowTask(null)
  }

  function handleIpsClick(ips) {
    setActiveIps((current) => (current?.id === ips.id ? null : ips))
    setActiveProduct(null)
  }

  function handleProductClick(product) {
    setActiveProduct((current) => (current?.id === product.id ? null : product))
  }

  function handleWorkflowStageClick(workflowStage) {
    setActiveWorkflowStage((current) => (current?.id === workflowStage.id ? null : workflowStage))
    setActiveWorkflowTask(null)
  }

  function handleWorkflowTaskClick(workflowTask) {
    if (!workflowTask) {
      setActiveWorkflowTask(null)
      return
    }
    setActiveWorkflowTask((current) => (current?.id === workflowTask.id ? null : workflowTask))
  }

  function handleClearScene() {
    setActiveScene(null)
    setActiveWorkflowStage(null)
    setActiveWorkflowTask(null)
  }

  function handleClearIps() {
    setActiveIps(null)
    setActiveProduct(null)
  }

  function handleClearWorkflowStage() {
    setActiveWorkflowStage(null)
    setActiveWorkflowTask(null)
  }

  function handleClearAllFilters() {
    setActiveScene(null)
    setActiveIps(null)
    setActiveProduct(null)
    setActiveWorkflowStage(null)
    setActiveWorkflowTask(null)
    setQuery('')
    setFocusedPackageId(null)
  }

  async function handleLoadPackageDetail(packageItem) {
    const detail = await knowledgePackageDetailService.getKnowledgePackageDetail(packageItem?.id)
    try {
      await recentUsageService.record(packageItem)
      setRecentUsage(await recentUsageService.list())
    } catch {
      // Detail access remains successful when non-critical usage recording fails.
    }
    return detail
  }

  async function handleToggleFavorite(packageItem) {
    if (favoritePendingIds.includes(packageItem.id)) return
    setFavoritePendingIds((items) => [...items, packageItem.id])
    try {
      const existing = favorites.find((item) => item.knowledgePackageId === packageItem.id)
      if (existing) await favoriteService.remove(existing)
      else await favoriteService.create(packageItem.id)
      setFavorites(await favoriteService.list())
    } finally {
      setFavoritePendingIds((items) => items.filter((id) => id !== packageItem.id))
    }
  }

  function handleDocumentUse(packageItem, documentItem) {
    setRecentUsage(addRecentUsage(createRecentFileItem(packageItem, documentItem)))
  }

  async function handleRecentUsageClick(item) {
    setRecentUsage(addRecentUsage(item))

    if (item.type === 'file') {
      if (!handleOpenDocument(item.url)) {
        await confirm({
          title: '文件尚未配置访问链接',
          description: '该文件尚未配置访问链接，当前仅登记了文件元数据。',
          confirmText: '知道了',
          cancelText: '',
        })
      }
      return
    }

    const nextScene = workScenes.find((scene) => scene.id === item.sceneId) ?? null
    const nextProduct = products.find((product) => product.id === item.productId) ?? null
    const nextIps = productCategories.find((ips) => ips.id === (item.ipsId ?? nextProduct?.ipsId)) ?? null
    const nextWorkflowStage =
      workflowStages.find((workflowStage) => workflowStage.id === item.workflowStageId) ?? null
    const nextWorkflowTask =
      workflowTasks.find((workflowTask) => workflowTask.id === item.workflowTaskId) ?? null

    setActiveScene(nextScene)
    setActiveIps(nextIps)
    setActiveProduct(nextProduct)
    setActiveWorkflowStage(nextWorkflowStage)
    setActiveWorkflowTask(nextWorkflowTask)
    setQuery('')
    setFocusedPackageId(item.entityId)
  }

  function handleAsk() {
    const text = message.trim()
    if (!text) return
    setChatMessages((current) => [
      ...current,
      { role: 'user', text },
      { role: 'assistant', text: '已收到你的问题，后续将接入知识库和大模型能力。' },
    ])
    setMessage('')
  }

  async function handleOpenPackageDocument(packageItem, documentItem) {
    handleDocumentUse(packageItem, documentItem)
    const response = await fileService.downloadFileAsset(documentItem)

    if (response?.success && response.data?.blob) {
      downloadBlobResponse(response.data, documentItem.originalFilename ?? documentItem.name ?? 'download')
      return
    }

    if (response?.success && response.data?.downloadUrl && handleOpenDocument(response.data.downloadUrl)) {
      return
    }

    if (!handleOpenDocument(documentItem.url)) {
      await confirm({
        title: '文件尚未配置访问链接',
        description: response?.error ?? '该文件尚未配置访问链接，当前仅登记了文件元数据。',
        confirmText: '知道了',
        cancelText: '',
      })
    }
  }

  async function handlePreviewPackageDocument(packageItem, documentItem) {
    handleDocumentUse(packageItem, documentItem)

    if (!isPreviewSupported(documentItem)) {
      await confirm({
        title: '暂不支持在线预览',
        description: '当前文件类型不在安全预览白名单内，请使用下载方式访问。',
        confirmText: '知道了',
        cancelText: '',
      })
      return
    }

    const previewKey = getFilePreviewKey(documentItem)
    if (!previewKey || previewPendingRef.current.has(previewKey)) return
    previewPendingRef.current.add(previewKey)
    setPreviewPendingIds((current) => [...current, previewKey])

    try {
      const response = await fileService.previewFileAsset(documentItem)
      if (response?.success && response.data?.blob && previewBlobResponse(response.data)) return

      if (response?.success && response.data?.previewUrl && handleOpenDocument(response.data.previewUrl)) return

      await confirm({
        title: '文件暂不可预览',
        description: '该文件暂时无法在线预览，请下载后查看。',
        confirmText: '知道了',
        cancelText: '',
      })
    } catch {
      await confirm({
        title: '文件暂不可预览',
        description: '该文件暂时无法在线预览，请下载后查看。',
        confirmText: '知道了',
        cancelText: '',
      })
    } finally {
      previewPendingRef.current.delete(previewKey)
      setPreviewPendingIds((current) => current.filter((item) => item !== previewKey))
    }
  }

  async function handleClearRecentUsage() {
    const ok = await confirm({
      title: '确认删除？',
      description: '此操作不可撤销，请确认是否继续。',
      confirmText: '删除',
      cancelText: '取消',
      danger: true,
    })
    if (!ok) return
    await recentUsageService.clear()
    setRecentUsage([])
  }

  if (auth.authRequired && [AUTH_STATUS.IDLE, AUTH_STATUS.LOADING].includes(auth.status)) {
    return (
      <main className="workspace">
        <TopHeader activePage={activePage} onPageChange={setActivePage} />
        <section className="authStatePanel">
          <h2>正在验证开发身份……</h2>
          <p>请稍候，系统正在获取当前开发用户。</p>
        </section>
      </main>
    )
  }

  if (
    auth.authRequired &&
    [AUTH_STATUS.UNAUTHORIZED, AUTH_STATUS.FORBIDDEN, AUTH_STATUS.ERROR].includes(auth.status)
  ) {
    return (
      <main className="workspace">
        <TopHeader activePage={activePage} onPageChange={setActivePage} />
        <section className="authStatePanel">
          <h2>{getAuthStateTitle(auth.status)}</h2>
          <p>{auth.error}</p>
          <button onClick={auth.refreshCurrentUser}>重试</button>
        </section>
      </main>
    )
  }

  return (
    <main className="workspace">
      <TopHeader activePage={activePage} onPageChange={setActivePage} />
      {activePage === 'maintenance' ? (
        <MaintenancePage
          packages={managedPackages}
          scenes={workScenes}
          ipsItems={ipsItems}
          products={products}
          workflowStages={workflowStages}
          workflowTasks={workflowTasks}
          onPackagesChange={setManagedPackages}
          onProductsChange={setProducts}
          onResetKnowledgePacks={async () => {
            if (appConfig.dataSource !== 'api') {
              const refreshedPackages = documentService.resetKnowledgePacks()
              setManagedPackages(refreshedPackages)
              return { summary: null, packages: refreshedPackages }
            }
            const summary = await documentService.resetKnowledgePacks()
            const dictionaries = { scenes: workScenes, products, workflowStages, workflowTasks }
            const refreshedPackages = await maintenanceApiService.getKnowledgePackages(dictionaries)
            setManagedPackages(refreshedPackages)
            setFocusedPackageId(null)
            setSearchReloadKey((current) => current + 1)
            return { summary, packages: refreshedPackages }
          }}
          dataError={currentDataError}
        />
      ) : (
        <WorkbenchPage
          activeScene={activeScene}
          activeIps={activeIps}
          activeProduct={activeProduct}
          activeWorkflowStage={activeWorkflowStage}
          activeWorkflowTask={activeWorkflowTask}
          activeResults={activeResults}
          dataError={currentDataError}
          searchStatus={searchState.status}
          searchError={resultState.error}
          pagination={searchState.pagination}
          query={query}
          onQueryChange={handleQueryChange}
          onSearchSubmit={handleSearchSubmit}
          resultNavigationIntent={submittedSearchNavigation}
          products={visibleProducts}
          allProducts={products}
          productDataStatus={productDataStatus}
          hasAnyFilter={hasAnyFilter}
          totalProductCount={totalProductCount}
          scenes={workScenes}
          ipsItems={productCategories}
          workflowStages={workflowStages}
          workflowTasks={workflowTasks}
          onSceneClick={handleSceneClick}
          onIpsClick={handleIpsClick}
          onProductClick={handleProductClick}
          onWorkflowStageClick={handleWorkflowStageClick}
          onWorkflowTaskClick={handleWorkflowTaskClick}
          onClearScene={handleClearScene}
          onClearIps={handleClearIps}
          onClearProduct={() => setActiveProduct(null)}
          onClearWorkflowStage={handleClearWorkflowStage}
          onClearWorkflowTask={() => setActiveWorkflowTask(null)}
          onClearQuery={handleClearQuery}
          onClearAllFilters={handleClearAllFilters}
          recentUsage={recentUsage}
          favorites={favorites}
          favoritePendingIds={favoritePendingIds}
          previewPendingIds={previewPendingIds}
          focusedPackageId={focusedPackageId}
          onToggleFavorite={handleToggleFavorite}
          onLoadPackageDetail={handleLoadPackageDetail}
          detailReloadKey={`${auth.status}:${auth.currentUser?.id ?? ''}`}
          onOpenDocument={handleOpenPackageDocument}
          onPreviewDocument={handlePreviewPackageDocument}
          onRecentUsageClick={handleRecentUsageClick}
          onClearRecentUsage={handleClearRecentUsage}
          onPageChange={setSearchPage}
          onReloadSearch={() => setSearchReloadKey((current) => current + 1)}
        />
      )}

      {appConfig.enableAiAssistant && (
        <FloatingAssistant
          isOpen={aiOpen}
          chatMessages={chatMessages}
          message={message}
          onToggle={() => setAiOpen((current) => !current)}
          onClose={() => setAiOpen(false)}
          onMessageChange={setMessage}
          onSend={handleAsk}
        />
      )}
    </main>
  )
}

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <ConfirmDialogProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ConfirmDialogProvider>
  </ErrorBoundary>,
)

function getAuthStateTitle(status) {
  if (status === AUTH_STATUS.UNAUTHORIZED) return '登录状态已失效'
  if (status === AUTH_STATUS.FORBIDDEN) return '当前开发账号不可用'
  return '后端服务暂不可用'
}

function getSearchStatusFromError(error) {
  if (error?.status === 401 || error?.name === 'ApiUnauthorizedError') return 'unauthorized'
  if (error?.status === 403 || error?.name === 'ApiForbiddenError') return 'forbidden'
  if (error?.name === 'ApiNetworkError') return 'network-error'
  return 'error'
}
