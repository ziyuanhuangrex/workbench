/**
 * ------------------------------------------------------------------
 * File Name   : ErrorBoundary.jsx
 * Module      : UI 组件
 * Description : 为整个工作台提供 React 渲染错误兜底。
 * Responsibilities :
 *   - 捕获子组件渲染错误。
 *   - 展示友好的刷新提示。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="workspace">
          <section className="mainPanel">
            <div className="errorFallback">
              <strong>页面加载遇到问题</strong>
              <p>当前工作台暂时无法正常展示，请刷新页面或联系资料维护人员。</p>
              <button type="button" onClick={() => window.location.reload()}>
                刷新页面
              </button>
            </div>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}
