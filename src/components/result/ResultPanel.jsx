/**
 * ------------------------------------------------------------------
 * File Name   : ResultPanel.jsx
 * Module      : UI 组件
 * Description : 展示知识包匹配结果及包内文件列表。
 * Responsibilities :
 *   - 渲染匹配知识包列表。
 *   - 支持展开知识包并打开包内文件。
 *
 * Dependencies :
 *   - React
 *   - ResultEmptyState
 *   - pathUtils
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { useEffect, useRef, useState } from 'react'
import { formatCurrentPath } from '../../utils/pathUtils.js'
import { getFilePreviewKey, isPreviewSupported } from '../../utils/documentViewUtils.js'
import { shouldNavigateToSearchResults } from '../../utils/searchResultNavigation.js'
import ResultEmptyState from './ResultEmptyState.jsx'

export default function ResultPanel({
  activeScene,
  activeIps,
  activeProduct,
  activeWorkflowStage,
  activeWorkflowTask,
  activeResults,
  dataError,
  searchStatus = 'idle',
  searchError,
  pagination,
  hasAnyFilter,
  query,
  resultNavigationIntent = null,
  focusedPackageId,
  favorites = [],
  favoritePendingIds = [],
  previewPendingIds = [],
  onToggleFavorite,
  onLoadPackageDetail,
  detailReloadKey,
  onOpenDocument,
  onPreviewDocument,
  onClearFilters,
  onPageChange,
  onReloadSearch,
}) {
  const [expandedPackageIds, setExpandedPackageIds] = useState([])
  const [packageDetails, setPackageDetails] = useState({})
  const [packageDetailStates, setPackageDetailStates] = useState({})
  const detailRequestSeq = useRef({})
  const mountedRef = useRef(true)
  const resultPanelRef = useRef(null)
  const pendingNavigationRef = useRef(null)
  const navigationSawLoadingRef = useRef(false)
  const handledNavigationTokenRef = useRef(0)
  const hasQuery = query.trim().length > 0
  const isLoading = searchStatus === 'loading'
  const isUnauthorized = searchStatus === 'unauthorized'
  const isForbidden = searchStatus === 'forbidden'
  const isNetworkError = searchStatus === 'network-error'
  const isError = searchStatus === 'error'
  const total = pagination?.total ?? activeResults.length
  const totalPages = pagination?.totalPages ?? 0
  const currentPage = pagination?.page ?? 1

  useEffect(() => {
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!resultNavigationIntent) {
      pendingNavigationRef.current = null
      navigationSawLoadingRef.current = false
      return
    }
    if (pendingNavigationRef.current?.token !== resultNavigationIntent.token) {
      pendingNavigationRef.current = resultNavigationIntent
      navigationSawLoadingRef.current = false
    }
    if (searchStatus === 'loading') {
      navigationSawLoadingRef.current = true
      return
    }
    if (!navigationSawLoadingRef.current || handledNavigationTokenRef.current === resultNavigationIntent.token) return
    if (!shouldNavigateToSearchResults({
      intent: pendingNavigationRef.current,
      keyword: query,
      status: searchStatus,
      requestSeq: pendingNavigationRef.current.token,
      latestRequestSeq: resultNavigationIntent.token,
      page: 1,
    })) return

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    resultPanelRef.current?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    })
    handledNavigationTokenRef.current = resultNavigationIntent.token
  }, [query, resultNavigationIntent, searchStatus])

  useEffect(() => {
    if (!focusedPackageId) return
    const focusedPackage = activeResults.find((item) => item.id === focusedPackageId)
    if (!focusedPackage) return

    setExpandedPackageIds((current) =>
      current.includes(focusedPackageId) ? current : [...current, focusedPackageId],
    )
    void loadPackageDetail(focusedPackage)

    window.setTimeout(() => {
      document
        .getElementById(`knowledge-package-${focusedPackageId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 80)
  }, [activeResults, focusedPackageId])

  useEffect(() => {
    if (expandedPackageIds.length === 0) return

    setPackageDetails({})
    setPackageDetailStates({})
    expandedPackageIds.forEach((id) => {
      const packageItem = activeResults.find((item) => item.id === id)
      if (packageItem) {
        void loadPackageDetail(packageItem)
      }
    })
  }, [detailReloadKey])

  function togglePackage(packageItem) {
    const isExpanded = expandedPackageIds.includes(packageItem.id)

    if (!isExpanded) {
      void loadPackageDetail(packageItem)
    }

    setExpandedPackageIds((current) =>
      isExpanded
        ? current.filter((id) => id !== packageItem.id)
        : [...current, packageItem.id],
    )
  }

  async function loadPackageDetail(packageItem) {
    if (!packageItem?.id) return

    const packageId = packageItem.id
    const nextSeq = (detailRequestSeq.current[packageId] ?? 0) + 1
    detailRequestSeq.current[packageId] = nextSeq

    setPackageDetailStates((current) => ({
      ...current,
      [packageId]: { status: 'loading', error: null },
    }))

    try {
      const detail = onLoadPackageDetail
        ? await onLoadPackageDetail(packageItem)
        : packageItem

      if (!mountedRef.current || detailRequestSeq.current[packageId] !== nextSeq) return

      const files = detail?.documents ?? detail?.files ?? []
      setPackageDetails((current) => ({
        ...current,
        [packageId]: detail,
      }))
      setPackageDetailStates((current) => ({
        ...current,
        [packageId]: { status: files.length > 0 ? 'success' : 'empty-files', error: null },
      }))
    } catch (error) {
      if (!mountedRef.current || detailRequestSeq.current[packageId] !== nextSeq) return

      setPackageDetailStates((current) => ({
        ...current,
        [packageId]: { status: getDetailStatusFromError(error), error },
      }))
    }
  }

  return (
    <section className="resultPanel" ref={resultPanelRef}>
      <div className="sectionTitle compactTitle">
        <div>
          <p className="eyebrow">知识包结果</p>
          <h2>匹配知识包</h2>
        </div>
        <span>{isLoading ? '检索中...' : `已匹配：${total} 个知识包`}</span>
      </div>

      <div className="conditionStrip threeDimensionConditionStrip">
        <span>当前路径：{formatCurrentPath(activeScene, activeWorkflowStage, activeWorkflowTask)}</span>
        <span>IPS：{activeIps?.name ?? '全部'}</span>
        <span>产品：{activeProduct?.name ?? '全部'}</span>
      </div>

      {isLoading && (
        <div className="resultLoading">
          <span />
          <p>正在检索匹配知识包...</p>
        </div>
      )}

      {dataError ? (
        <ResultEmptyState
          title="数据加载遇到问题"
          description="当前资料数据暂时无法读取，请稍后重试或联系资料维护人员。"
        />
      ) : isLoading && activeResults.length === 0 ? (
        null
      ) : isUnauthorized ? (
        <ResultEmptyState
          title="当前开发身份未认证"
          description="请检查开发身份配置，或切换为有效的开发用户后重试。"
          actionLabel="重新检索"
          onAction={onReloadSearch}
        />
      ) : isForbidden ? (
        <ResultEmptyState
          title="当前账号没有检索权限"
          description="后端已识别当前身份，但该账号没有访问知识检索接口的权限。"
        />
      ) : isNetworkError ? (
        <ResultEmptyState
          title="暂时无法连接后端服务"
          description="请确认后端服务已经启动，并检查 API 地址和网络连接。"
          actionLabel="重新检索"
          onAction={onReloadSearch}
        />
      ) : isError ? (
        <ResultEmptyState
          title="检索请求失败"
          description={searchError?.message || '当前检索请求未能完成，请稍后重试。'}
          actionLabel="重新检索"
          onAction={onReloadSearch}
        />
      ) : activeResults.length === 0 ? (
        <ResultEmptyState
          title={hasAnyFilter ? '暂未找到相关知识包' : '暂无可展示的知识包'}
          description={
            hasAnyFilter
              ? '请尝试更换关键词。'
              : '当前本地知识库为空，可以先到资料维护中新增知识包。'
          }
          actionLabel={hasAnyFilter ? '清空筛选' : undefined}
          onAction={hasAnyFilter ? onClearFilters : undefined}
        />
      ) : (
        <>
          <div className="resultList">
            {activeResults.map((item) => {
            const detailItem = packageDetails[item.id] ?? item
            const packageDocuments = detailItem.documents ?? detailItem.files ?? []
            const detailState = packageDetailStates[item.id] ?? { status: 'idle', error: null }
            const isExpanded = expandedPackageIds.includes(item.id)

            return (
              <article
                key={item.id}
                id={`knowledge-package-${item.id}`}
                className="resultCard knowledgePackageCard"
              >
                <div className="resultCardMain">
                  <div>
                    <strong>{item.name}</strong>
                    <p>{item.description || '暂无描述'}</p>
                  </div>
                  <div className="resultTagList">
                    {(item.tags ?? []).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>

                <div className="resultMetaGrid">
                  <span>场景：{item.sceneName}</span>
                  <span>IPS：{item.ipsName}</span>
                  <span>产品：{item.productName}</span>
                  <span>工作流：{item.workflowStageName}</span>
                  <span>工作产出：{item.workflowTaskName}</span>
                  <span>包含文件：{item.fileCount ?? packageDocuments.length} 个</span>
                </div>

                {item.matchedFiles?.length > 0 && (
                  <div className="searchHitSummary" role="status">
                    <strong>命中文件</strong>
                    {item.matchedFiles.map((match) => {
                      const searchTitle = match.searchTitle?.trim()
                      const currentFileName = match.currentFileName?.trim() || match.actualFileName?.trim() || match.displayName
                      const showSearchTitle = searchTitle && searchTitle !== currentFileName
                      const currentFileType = [match.currentFileExtension, match.currentFileMimeType].filter(Boolean).join(' / ')

                      return (
                        <div className="searchHitItem" key={match.packageFileId}>
                          {showSearchTitle && <span><b>检索标题：</b>{searchTitle}</span>}
                          <span><b>当前文件：</b>{currentFileName}</span>
                          {currentFileType && <span><b>文件类型：</b>{currentFileType}</span>}
                          <span><b>命中原因：</b>{match.matchFields.join('、')}</span>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div className="resultActions knowledgePackageActions">
                  <button
                    type="button"
                    className="favoriteActionButton"
                    disabled={favoritePendingIds.includes(item.id)}
                    onClick={() => onToggleFavorite?.(item)}
                    aria-pressed={favorites.some((favorite) => favorite.knowledgePackageId === item.id)}
                  >
                    {favorites.some((favorite) => favorite.knowledgePackageId === item.id) ? '取消收藏' : '收藏'}
                  </button>
                  <button type="button" className="expandPackageButton" onClick={() => togglePackage(item)} aria-expanded={isExpanded}>
                    {isExpanded ? '收起' : '展开'}
                  </button>
                </div>

                {isExpanded && (
                  <div className="packageDocumentList">
                    <PackageDetailState
                      state={detailState}
                      packageItem={item}
                      onRetry={loadPackageDetail}
                    />
                    {['success', 'empty-files'].includes(detailState.status) && packageDocuments.length === 0 && (
                      <div className="packageDocumentEmpty">当前知识包暂无文件</div>
                    )}
                    {['success', 'empty-files'].includes(detailState.status) && packageDocuments.map((document) => (
                      <div key={document.id} className="packageDocumentItem">
                        <div>
                          <strong>{document.title ?? document.name}</strong>
                          <span>
                            {document.format ?? document.type ?? 'file'} / {document.owner || '未填写负责人'} / {document.updatedAt || '暂无更新时间'} / {document.status || '暂无状态'}
                          </span>
                          {document.currentVersion === null && (
                            <span>暂无可用版本</span>
                          )}
                          {document.storageStatus === 'metadata-only' && (
                            <span>文件内容尚未上传到服务器，当前仅登记元数据。</span>
                          )}
                        </div>
                        <div className="packageFileActions">
                          {isPreviewSupported(document) && (
                            <button
                              type="button"
                              disabled={document.storageStatus === 'metadata-only' || previewPendingIds.includes(getFilePreviewKey(document))}
                              title={document.storageStatus === 'metadata-only' ? '文件内容尚未上传到服务器' : '在线预览'}
                              onClick={() => onPreviewDocument?.(item, document)}
                            >
                              {previewPendingIds.includes(getFilePreviewKey(document)) ? '预览中...' : '预览'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={document.storageStatus === 'metadata-only' && !document.url}
                            title={document.storageStatus === 'metadata-only' && !document.url ? '该文件尚未配置访问链接' : '下载文件'}
                            onClick={() => {
                              onOpenDocument(item, document)
                            }}
                          >
                            下载
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            )
            })}
          </div>

          {totalPages > 0 && (
            <div className="resultPagination">
              <button
                type="button"
                disabled={currentPage <= 1 || isLoading}
                onClick={() => onPageChange?.(currentPage - 1)}
              >
                上一页
              </button>
              <span>
                第 {currentPage} / {totalPages} 页
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages || isLoading}
                onClick={() => onPageChange?.(currentPage + 1)}
              >
                下一页
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function PackageDetailState({ state, packageItem, onRetry }) {
  if (state.status === 'idle') return null

  if (state.status === 'loading') {
    return <div className="packageDetailStatus">正在加载知识包详情...</div>
  }

  if (state.status === 'not-found') {
    return <div className="packageDetailStatus warning">知识包不存在或已被删除</div>
  }

  if (state.status === 'unauthorized') {
    return <div className="packageDetailStatus warning">当前开发身份未认证</div>
  }

  if (state.status === 'forbidden') {
    return <div className="packageDetailStatus warning">当前账号没有查看该知识包的权限</div>
  }

  if (['network-error', 'error'].includes(state.status)) {
    return (
      <div className="packageDetailStatus warning">
        <span>暂时无法加载知识包详情</span>
        <button type="button" onClick={() => onRetry(packageItem)}>重试</button>
      </div>
    )
  }

  return null
}

function getDetailStatusFromError(error) {
  if (error?.status === 401 || error?.name === 'ApiUnauthorizedError') return 'unauthorized'
  if (error?.status === 403 || error?.name === 'ApiForbiddenError') return 'forbidden'
  if (error?.status === 404 || error?.code === 'NOT_FOUND') return 'not-found'
  if (error?.name === 'ApiNetworkError') return 'network-error'
  return 'error'
}
