/**
 * ------------------------------------------------------------------
 * File Name   : MetricCard.jsx
 * Module      : UI 组件
 * Description : 渲染顶部状态栏中的单个指标卡片。
 * Responsibilities :
 *   - 展示指标名称和数值。
 *   - 根据 tone 应用不同视觉强调。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export default function MetricCard({ label, value, tone }) {
  return (
    <div className={`metricCard ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
