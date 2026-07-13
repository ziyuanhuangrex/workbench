/**
 * ------------------------------------------------------------------
 * File Name   : ResultPanel.jsx
 * Module      : UI 组件
 * Description : 展示知识包匹配结果及包内文件列表。
 * Responsibilities :
 *   - 渲染匹配知识包列表。
 *   - 支持展开知识包并打开包内文件。
 *   - 展示搜索后的需求识别推荐摘要。
 *
 * Dependencies :
 *   - React
 *   - RecommendationPanel
 *   - ResultEmptyState
 *   - recommendationUtils
 *   - pathUtils
 *   - documentViewUtils
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { useEffect, useMemo, useState } from 'react'
import RecommendationPanel from '../recommendation/RecommendationPanel.jsx'
import { handleOpenDocument } from '../../utils/documentViewUtils.js'
import { formatCurrentPath } from '../../utils/pathUtils.js'
import { buildRecommendationGroups } from '../../utils/recommendationUtils.js'
import ResultEmptyState from './ResultEmptyState.jsx'

export default function ResultPanel({
  activeScene,
  activeIps,
  activeProduct,
  activeWorkflowStage,
  activeWorkflowTask,
  activeResults,
  dataError,
  hasAnyFilter,
  query,
  focusedPackageId,
  onPackageUse,
  onDocumentUse,
  onClearFilters,
}) {
  const [expandedPackageIds, setExpandedPackageIds] = useState([])
  const recommendationGroups = useMemo(
    () => buildRecommendationGroups(activeResults),
    [activeResults],
  )
  const hasQuery = query.trim().length > 0

  useEffect(() => {
    if (!focusedPackageId) return
    if (!activeResults.some((item) => item.id === focusedPackageId)) return

    setExpandedPackageIds((current) =>
      current.includes(focusedPackageId) ? current : [...current, focusedPackageId],
    )

    window.setTimeout(() => {
      document
        .getElementById(`knowledge-package-${focusedPackageId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 80)
  }, [activeResults, focusedPackageId])

  function togglePackage(packageItem) {
    const isExpanded = expandedPackageIds.includes(packageItem.id)

    if (!isExpanded) {
      onPackageUse(packageItem)
    }

    setExpandedPackageIds((current) =>
      isExpanded
        ? current.filter((id) => id !== packageItem.id)
        : [...current, packageItem.id],
    )
  }

  return (
    <section className="resultPanel">
      <div className="sectionTitle compactTitle">
        <div>
          <p className="eyebrow">知识包结果</p>
          <h2>匹配知识包</h2>
        </div>
        <span>已匹配：{activeResults.length} 个知识包</span>
      </div>

      <div className="conditionStrip threeDimensionConditionStrip">
        <span>当前路径：{formatCurrentPath(activeScene, activeWorkflowStage, activeWorkflowTask)}</span>
        <span>IPS：{activeIps?.name ?? '全部'}</span>
        <span>产品：{activeProduct?.name ?? '全部'}</span>
      </div>

      {hasQuery && (
        <RecommendationPanel
          query={query}
          recommendationGroups={recommendationGroups}
        />
      )}

      {dataError ? (
        <ResultEmptyState
          title="数据加载遇到问题"
          description="当前资料数据暂时无法读取，请稍后重试或联系资料维护人员。"
        />
      ) : activeResults.length === 0 ? (
        <ResultEmptyState
          title={hasAnyFilter ? '没有找到匹配的知识包' : '暂无可展示的知识包'}
          description={
            hasAnyFilter
              ? '可以减少筛选条件，或换一个更接近客户需求的关键词再试。'
              : '当前本地知识库为空，可以先到资料维护中新增知识包。'
          }
          actionLabel={hasAnyFilter ? '清空筛选' : undefined}
          onAction={hasAnyFilter ? onClearFilters : undefined}
        />
      ) : (
        <div className="resultList">
          {activeResults.map((item) => {
            const packageDocuments = item.documents ?? item.files ?? []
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
                  <span>包含文件：{packageDocuments.length} 个</span>
                </div>

                <div className="resultActions">
                  <button onClick={() => togglePackage(item)}>
                    {isExpanded ? '收起' : '展开'}
                  </button>
                </div>

                {isExpanded && (
                  <div className="packageDocumentList">
                    {packageDocuments.map((document) => (
                      <div key={document.id} className="packageDocumentItem">
                        <div>
                          <strong>{document.title ?? document.name}</strong>
                          <span>{document.format ?? document.type ?? 'file'} / {document.owner || '未填写负责人'} / {document.updatedAt} / {document.status}</span>
                          {document.storageStatus === 'metadata-only' && (
                            <span>文件内容尚未上传到服务器，当前仅登记元数据。</span>
                          )}
                        </div>
                        <button
                          disabled={!document.url}
                          onClick={() => {
                            onDocumentUse(item, document)
                            handleOpenDocument(document.url)
                          }}
                        >
                          打开文件
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
