/**
 * ------------------------------------------------------------------
 * File Name   : TopHeader.jsx
 * Module      : UI 组件
 * Description : 渲染工作台顶部导航和页面切换入口。
 * Responsibilities :
 *   - 展示工作台标题和副标题。
 *   - 提供知识检索与资料维护页面切换按钮。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import DevelopmentIdentitySwitcher from '../development/DevelopmentIdentitySwitcher.jsx'

export default function TopHeader({ activePage, onPageChange }) {
  return (
    <header className="appHeader">
      <div className="appHeaderInner">
        <div>
          <h1>制造解决方案组工作台</h1>
          <span>Knowledge Workbench</span>
        </div>
        <nav className="headerNav" aria-label="页面入口">
          <button
            className={activePage === 'workbench' ? 'active' : ''}
            onClick={() => onPageChange('workbench')}
          >
            知识检索
          </button>
          <button
            className={activePage === 'maintenance' ? 'active' : ''}
            onClick={() => onPageChange('maintenance')}
          >
            资料维护
          </button>
        </nav>
        <DevelopmentIdentitySwitcher />
      </div>
    </header>
  )
}
