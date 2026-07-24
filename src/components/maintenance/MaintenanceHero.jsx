/**
 * ------------------------------------------------------------------
 * File Name   : MaintenanceHero.jsx
 * Module      : UI 组件
 * Description : 渲染资料维护页顶部入口区。
 * Responsibilities :
 *   - 展示资料维护说明。
 *   - 提供新增知识包和开发环境重置演示数据入口。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { appConfig } from '../../config/appConfig.js'

export default function MaintenanceHero({ onCreate, onReset, resetLoading = false }) {
  return (
    <div className="maintenanceHero">
      <div>
        <p className="eyebrow">资料维护</p>
        <h2>知识包维护列表</h2>
        <span>先选择或创建知识包，再进入详情维护包内文件。</span>
      </div>
      <button onClick={onCreate}>新增知识包</button>
      {appConfig.enableDevTools && appConfig.enableResetButton && (
        <button className="secondaryHeroButton" onClick={onReset} disabled={resetLoading}>{resetLoading ? '正在恢复…' : '重置演示数据'}</button>
      )}
    </div>
  )
}
