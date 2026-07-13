/**
 * ------------------------------------------------------------------
 * File Name   : MetricBar.jsx
 * Module      : UI 组件
 * Description : 渲染知识检索页顶部指标状态栏。
 * Responsibilities :
 *   - 展示产品数量、工作流阶段和匹配知识包数量。
 *   - 组合多个 MetricCard 形成状态栏。
 *
 * Dependencies :
 *   - MetricCard
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import MetricCard from './MetricCard.jsx'

export default function MetricBar({ productCount, workflowStageCount, stageEntryCount }) {
  return (
    <section className="metricBar" aria-label="数据概览">
      <MetricCard label="产品数量" value={productCount} tone="blue" />
      <MetricCard label="工作流阶段" value={workflowStageCount} tone="green" />
      <MetricCard label="匹配知识包" value={stageEntryCount} tone="amber" />
      <MetricCard label="最近更新" value="07-07" tone="violet" />
    </section>
  )
}
