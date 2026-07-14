/**
 * ------------------------------------------------------------------
 * File Name   : ConfirmDialog.jsx
 * Module      : UI 组件
 * Description : 提供统一的二次确认弹窗。
 * Responsibilities :
 *   - 渲染普通确认和危险确认两种状态。
 *   - 支持遮罩关闭、ESC 关闭和 Enter 确认。
 *   - 展示确认按钮 Loading 状态，防止重复提交。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { useEffect } from 'react'

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmText = '确认',
  cancelText = '取消',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel?.()
      }
      if (event.key === 'Enter') {
        event.preventDefault()
        onConfirm?.()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onCancel, onConfirm, open])

  if (!open) return null

  return (
    <div className="confirmDialogOverlay" role="presentation" onMouseDown={onCancel}>
      <section
        className="confirmDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className={`confirmDialogIcon ${danger ? 'danger' : 'normal'}`}>
          {danger ? '!' : 'i'}
        </div>
        <div className="confirmDialogBody">
          <h2 id="confirm-dialog-title">{title}</h2>
          <div className="confirmDialogDescription">
            {String(description ?? '')
              .split('\n')
              .map((line, index) => (
                <p key={`${line}-${index}`}>{line}</p>
              ))}
          </div>
        </div>
        <footer className="confirmDialogActions">
          {cancelText && (
            <button type="button" className="confirmCancelButton" disabled={loading} onClick={onCancel}>
              {cancelText}
            </button>
          )}
          <button
            type="button"
            className={`confirmPrimaryButton ${danger ? 'danger' : 'normal'}`}
            disabled={loading}
            onClick={onConfirm}
          >
            {loading ? '处理中...' : confirmText}
          </button>
        </footer>
      </section>
    </div>
  )
}
