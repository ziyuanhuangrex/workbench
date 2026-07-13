/**
 * ------------------------------------------------------------------
 * File Name   : ResultEmptyState.jsx
 * Module      : UI 组件
 * Description : 展示结果区的空状态和错误兜底提示。
 * Responsibilities :
 *   - 渲染空状态标题和说明。
 *   - 在需要时提供清空筛选操作按钮。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export default function ResultEmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="resultEmpty">
      <strong>{title}</strong>
      <p>{description}</p>
      {actionLabel && (
        <button type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
