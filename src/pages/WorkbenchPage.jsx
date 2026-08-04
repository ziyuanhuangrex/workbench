/**
 * ------------------------------------------------------------------
 * File Name   : WorkbenchPage.jsx
 * Module      : UI 页面
 * Description : 组合知识检索页的搜索、筛选和结果展示模块。
 * Responsibilities :
 *   - 承载知识检索页面布局。
 *   - 连接筛选状态与各个展示组件。
 *   - 保持三维筛选与结果面板的页面结构。
 *
 * Dependencies :
 *   - FilterSummary
 *   - RecentUsagePanel
 *   - MetricBar
 *   - ScenarioWorkflowSelector
 *   - ProductDimension
 *   - ResultPanel
 *   - pathUtils
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import FilterSummary from '../FilterSummary.jsx'
import RecentUsagePanel from '../RecentUsagePanel.jsx'
import MetricBar from '../components/metrics/MetricBar.jsx'
import ProductDimension from '../components/product/ProductDimension.jsx'
import ResultPanel from '../components/result/ResultPanel.jsx'
import ScenarioWorkflowSelector from '../components/scenario/ScenarioWorkflowSelector.jsx'
import { formatCurrentPath } from '../utils/pathUtils.js'

export default function WorkbenchPage({
  activeScene,
  activeIps,
  activeProduct,
  activeWorkflowStage,
  activeWorkflowTask,
  activeResults,
  dataError,
  searchStatus,
  searchError,
  pagination,
  query,
  onQueryChange,
  onSearchSubmit,
  resultNavigationIntent,
  products,
  allProducts,
  productDataStatus,
  hasAnyFilter,
  totalProductCount,
  scenes,
  ipsItems,
  workflowStages,
  workflowTasks,
  onSceneClick,
  onIpsClick,
  onProductClick,
  onWorkflowStageClick,
  onWorkflowTaskClick,
  onClearScene,
  onClearIps,
  onClearProduct,
  onClearWorkflowStage,
  onClearWorkflowTask,
  onClearQuery,
  onClearAllFilters,
  recentUsage,
  favorites,
  favoritePendingIds,
  previewPendingIds,
  focusedPackageId,
  onToggleFavorite,
  onLoadPackageDetail,
  detailReloadKey,
  onOpenDocument,
  onPreviewDocument,
  onRecentUsageClick,
  onClearRecentUsage,
  onPageChange,
  onReloadSearch,
}) {
  return (
    <section className="mainPanel">
      <header className="topbar searchTopbar">
        <form
          className="searchBox demandSearchBox"
          onSubmit={(event) => {
            event.preventDefault()
            onSearchSubmit?.()
          }}
        >
          <label className="searchBoxLabel">
            <span>搜索</span>
            <input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="输入客户需求，如“无人机 / 质检 / 产线巡检 / 智能客服”"
            />
          </label>
          <button
            className="searchSubmitButton"
            type="button"
            disabled={!query.trim()}
            onClick={() => onSearchSubmit?.()}
          >
            搜索
          </button>
        </form>
      </header>

      <FilterSummary
        activeScene={activeScene}
        activeIps={activeIps}
        activeProduct={activeProduct}
        activeWorkflowStage={activeWorkflowStage}
        activeWorkflowTask={activeWorkflowTask}
        query={query}
        onClearScene={onClearScene}
        onClearIps={onClearIps}
        onClearProduct={onClearProduct}
        onClearWorkflowStage={onClearWorkflowStage}
        onClearWorkflowTask={onClearWorkflowTask}
        onClearQuery={onClearQuery}
        onClearAll={onClearAllFilters}
      />

      <RecentUsagePanel
        items={recentUsage}
        onItemClick={onRecentUsageClick}
        onClear={onClearRecentUsage}
      />

      <div className="contextBadges">
        <span>当前路径：{formatCurrentPath(activeScene, activeWorkflowStage, activeWorkflowTask)}</span>
        <span>当前 IPS：{activeIps?.name ?? '全部'}</span>
        <span>当前产品：{activeProduct?.name ?? '全部'}</span>
      </div>

      <MetricBar
        productCount={totalProductCount}
        workflowStageCount={workflowStages.length}
        stageEntryCount={pagination?.total ?? activeResults.length}
      />

      <section className="filterLayoutGrid">
        <ScenarioWorkflowSelector
          scenes={scenes}
          activeScene={activeScene}
          workflowStages={workflowStages}
          workflowTasks={workflowTasks}
          activeWorkflowStage={activeWorkflowStage}
          activeWorkflowTask={activeWorkflowTask}
          onSceneSelect={onSceneClick}
          onStageSelect={onWorkflowStageClick}
          onTaskSelect={onWorkflowTaskClick}
        />

        <ProductDimension
          ipsItems={ipsItems}
          products={products}
          allProducts={allProducts}
          productDataStatus={productDataStatus}
          activeIps={activeIps}
          activeProduct={activeProduct}
          onIpsSelect={onIpsClick}
          onProductSelect={onProductClick}
        />
      </section>

      <ResultPanel
        activeScene={activeScene}
        activeIps={activeIps}
        activeProduct={activeProduct}
        activeWorkflowStage={activeWorkflowStage}
        activeWorkflowTask={activeWorkflowTask}
        activeResults={activeResults}
        dataError={dataError}
        searchStatus={searchStatus}
        searchError={searchError}
        pagination={pagination}
        hasAnyFilter={hasAnyFilter}
        query={query}
        resultNavigationIntent={resultNavigationIntent}
        focusedPackageId={focusedPackageId}
        favorites={favorites}
        favoritePendingIds={favoritePendingIds}
        previewPendingIds={previewPendingIds}
        onToggleFavorite={onToggleFavorite}
        onLoadPackageDetail={onLoadPackageDetail}
        detailReloadKey={detailReloadKey}
        onOpenDocument={onOpenDocument}
        onPreviewDocument={onPreviewDocument}
        onClearFilters={onClearAllFilters}
        onPageChange={onPageChange}
        onReloadSearch={onReloadSearch}
      />
    </section>
  )
}
