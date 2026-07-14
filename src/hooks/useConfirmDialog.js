/**
 * ------------------------------------------------------------------
 * File Name   : useConfirmDialog.js
 * Module      : Hook
 * Description : 提供全局统一的确认弹窗调用能力。
 * Responsibilities :
 *   - 通过 Promise 封装 confirm 调用。
 *   - 避免多个确认框重复打开。
 *   - 为应用提供 ConfirmDialogProvider。
 *
 * Dependencies :
 *   - React
 *   - ConfirmDialog
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { createContext, createElement, useCallback, useContext, useRef, useState } from 'react'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'

const ConfirmDialogContext = createContext(null)

const defaultDialogState = {
  open: false,
  title: '',
  description: '',
  confirmText: '确认',
  cancelText: '取消',
  danger: false,
  loading: false,
}

export function ConfirmDialogProvider({ children }) {
  const resolverRef = useRef(null)
  const [dialogState, setDialogState] = useState(defaultDialogState)

  const closeDialog = useCallback((result) => {
    const resolver = resolverRef.current
    resolverRef.current = null
    setDialogState(defaultDialogState)
    resolver?.(result)
  }, [])

  const confirm = useCallback((options = {}) => {
    if (resolverRef.current) return Promise.resolve(false)

    return new Promise((resolve) => {
      resolverRef.current = resolve
      setDialogState({
        ...defaultDialogState,
        ...options,
        open: true,
        loading: false,
      })
    })
  }, [])

  const handleConfirm = useCallback(() => {
    if (!resolverRef.current || dialogState.loading) return
    setDialogState((current) => ({ ...current, loading: true }))
    window.setTimeout(() => closeDialog(true), 180)
  }, [closeDialog, dialogState.loading])

  const handleCancel = useCallback(() => {
    if (dialogState.loading) return
    closeDialog(false)
  }, [closeDialog, dialogState.loading])

  return createElement(
    ConfirmDialogContext.Provider,
    { value: confirm },
    children,
    createElement(ConfirmDialog, {
      open: dialogState.open,
      title: dialogState.title,
      description: dialogState.description,
      confirmText: dialogState.confirmText,
      cancelText: dialogState.cancelText,
      danger: dialogState.danger,
      loading: dialogState.loading,
      onConfirm: handleConfirm,
      onCancel: handleCancel,
    }),
  )
}

export function useConfirmDialog() {
  const confirm = useContext(ConfirmDialogContext)
  if (!confirm) {
    throw new Error('useConfirmDialog must be used within ConfirmDialogProvider')
  }
  return confirm
}
