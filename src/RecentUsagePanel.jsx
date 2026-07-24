/**
 * ------------------------------------------------------------------
 * File Name   : RecentUsagePanel.jsx
 * Module      : 界面组件
 * Description : 展示最近打开的知识包和文件，方便用户快速返回。
 * Responsibilities :
 *   - 展示最近使用项的类型、上下文和使用时间。
 *   - 触发知识包定位或文件打开操作。
 *   - 提供轻量的最近记录清空入口。
 *
 * Dependencies :
 *   - React
 *
 * Future :
 *   - 后续可与用户账号体系同步，实现跨设备最近使用记录。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import React from 'react'

export default function RecentUsagePanel({ items, onItemClick, onClear }) {
  return (
    <section className="recentUsagePanel" aria-label="最近使用">
      <div className="recentUsageHeader">
        <div>
          <p className="eyebrow">Recent Usage</p>
          <h2>最近使用</h2>
        </div>
        <button type="button" onClick={onClear}>清空</button>
      </div>

      <div className="recentUsageList">
        {!items.length && <span>暂无最近使用记录</span>}
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="recentUsageItem"
            onClick={() => onItemClick(item)}
          >
            <div>
              <strong>{item.name}</strong>
              <span>{item.type === 'package' ? '知识包' : '文件'} · {item.sceneName} · {item.productName}</span>
            </div>
            <time>{formatRecentTime(item.usedAt)}</time>
          </button>
        ))}
      </div>
    </section>
  )
}

function formatRecentTime(value) {
  if (!value) return '刚刚'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '刚刚'

  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}
