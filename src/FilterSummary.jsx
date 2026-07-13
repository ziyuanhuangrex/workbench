/**
 * ------------------------------------------------------------------
 * File Name   : FilterSummary.jsx
 * Module      : 界面组件
 * Description : 展示当前生效的筛选条件，并提供快速清除入口。
 * Responsibilities :
 *   - 展示场景、IPS、产品、工作流、工作产出和搜索词筛选标签。
 *   - 触发单个筛选条件取消和全部清空操作。
 *   - 仅根据外部传入状态生成展示，不额外维护筛选状态。
 *
 * Dependencies :
 *   - React
 *
 * Future :
 *   - 后续可支持常用筛选组合保存和筛选行为分析。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import React, { useState } from 'react'

const FADE_OUT_MS = 200

export default function FilterSummary({
  activeScene,
  activeIps,
  activeProduct,
  activeWorkflowStage,
  activeWorkflowTask,
  query,
  onClearScene,
  onClearIps,
  onClearProduct,
  onClearWorkflowStage,
  onClearWorkflowTask,
  onClearQuery,
  onClearAll,
}) {
  const [removingKey, setRemovingKey] = useState(null)
  const trimmedQuery = query.trim()

  const chips = [
    activeScene && {
      key: 'scene',
      label: activeScene.name,
      tone: 'scene',
      onRemove: onClearScene,
    },
    activeIps && {
      key: 'ips',
      label: activeIps.name,
      tone: 'ips',
      onRemove: onClearIps,
    },
    activeProduct && {
      key: 'product',
      label: activeProduct.name,
      tone: 'product',
      onRemove: onClearProduct,
    },
    activeWorkflowStage && {
      key: 'workflowStage',
      label: activeWorkflowStage.name,
      tone: 'workflowStage',
      onRemove: onClearWorkflowStage,
    },
    activeWorkflowTask && {
      key: 'workflowTask',
      label: activeWorkflowTask.name,
      tone: 'workflowTask',
      onRemove: onClearWorkflowTask,
    },
    trimmedQuery && {
      key: 'query',
      label: trimmedQuery,
      tone: 'query',
      onRemove: onClearQuery,
    },
  ].filter(Boolean)

  if (chips.length === 0) return null

  function removeWithFade(chip) {
    setRemovingKey(chip.key)
    window.setTimeout(() => {
      chip.onRemove()
      setRemovingKey(null)
    }, FADE_OUT_MS)
  }

  function clearAllWithFade() {
    setRemovingKey('all')
    window.setTimeout(() => {
      onClearAll()
      setRemovingKey(null)
    }, FADE_OUT_MS)
  }

  return (
    <section className="filterSummaryBar" aria-label="当前筛选">
      <div className="filterSummaryContent">
        <span className="filterSummaryLabel">当前筛选：</span>
        <div className="filterSummaryChips">
          {chips.map((chip) => (
            <button
              key={chip.key}
              className={`filterChip ${chip.tone} ${
                removingKey === chip.key || removingKey === 'all' ? 'removing' : ''
              }`}
              onClick={() => removeWithFade(chip)}
              type="button"
              aria-label={`取消筛选 ${chip.label}`}
            >
              <span>{chip.label}</span>
              <b aria-hidden="true">×</b>
            </button>
          ))}
        </div>
      </div>
      <button className="filterClearAll" type="button" onClick={clearAllWithFade}>
        清空全部
      </button>
    </section>
  )
}
