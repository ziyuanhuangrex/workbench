import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { getAuditDetailFields } from './operationAuditDetailModel.js'

export function OperationAuditDetailDialogView({ item, onClose, dialogRef }) {
  if (!item) return null
  return (
    <div className="operationAuditDetailOverlay" role="presentation" onMouseDown={onClose}>
      <section ref={dialogRef} className="operationAuditDetailDialog" role="dialog" aria-modal="true" aria-labelledby="operation-audit-detail-title" tabIndex={-1} onMouseDown={(event) => event.stopPropagation()}>
        <header className="operationAuditDetailHeader">
          <div><p className="eyebrow">操作日志</p><h2 id="operation-audit-detail-title">日志详情</h2></div>
          <button type="button" aria-label="关闭操作日志详情" title="关闭" onClick={onClose}>×</button>
        </header>
        <dl className="operationAuditDetailBody">
          {getAuditDetailFields(item).map(([label, value]) => (
            <div className={label === '变更信息' ? 'operationAuditDetailField fullWidth' : 'operationAuditDetailField'} key={label}>
              <dt>{label}</dt><dd>{label === '变更信息' ? <pre>{value}</pre> : value}</dd>
            </div>
          ))}
        </dl>
        <footer className="operationAuditDetailFooter"><button type="button" onClick={onClose}>返回</button></footer>
      </section>
    </div>
  )
}

export default function OperationAuditDetailDialog({ item, onClose }) {
  const dialogRef = useRef(null)
  const returnFocusRef = useRef(null)
  useEffect(() => {
    if (!item) return undefined
    returnFocusRef.current = document.activeElement
    dialogRef.current?.focus()
    const handleKeyDown = (event) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleKeyDown)
    return () => { document.removeEventListener('keydown', handleKeyDown); returnFocusRef.current?.focus?.() }
  }, [item, onClose])
  if (!item) return null
  const view = <OperationAuditDetailDialogView item={item} onClose={onClose} dialogRef={dialogRef} />
  return typeof document === 'undefined' ? view : createPortal(view, document.body)
}
