/** 真实文件上传弹窗。上传业务由父级 controller 负责，本组件只处理展示与弹窗交互。 */
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { formatDisplayDate, formatDisplayFileSize } from '../../utils/fileUtils.js'
import { acceptSelectedUploadFile, FILE_UPLOAD_STAGE_LABELS, getFileUploadModalState, isFileUploadBusy } from './fileUploadModalModel.js'

export function FileUploadModalView({ draft, error, stage, onChange, onSubmit, onCancel, dialogRef }) {
  const { busy, file, isNewVersion, displayStage } = getFileUploadModalState({ draft, stage, error })
  const titleId = 'file-upload-dialog-title'
  const descriptionId = 'file-upload-dialog-description'

  return (
    <div className="fileUploadOverlay" role="presentation" onMouseDown={busy ? undefined : onCancel}>
      <section
        ref={dialogRef}
        className="fileUploadDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="fileUploadHeader">
          <div>
            <p className="eyebrow">文件上传</p>
            <h2 id={titleId}>{isNewVersion ? '上传新版本' : '上传新文件'}</h2>
            <p id={descriptionId}>
              {isNewVersion ? '选择本地文件，为当前文件创建一个可追溯的新版本。' : '上传真实文件内容，并创建新的文件资产与初始版本。'}
            </p>
          </div>
          <button className="fileUploadCloseButton" type="button" aria-label="关闭上传弹窗" title="关闭" onClick={onCancel} disabled={busy}>
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div className="fileUploadBody">
          {isNewVersion ? (
            <div className="fileUploadContextCard">
              <div><span>当前文件</span><strong>{draft.targetFileName || '未命名文件'}</strong></div>
              <div className="fileUploadContextMeta">
                {draft.targetCurrentVersion && <span>当前版本 v{draft.targetCurrentVersion}</span>}
                {draft.targetFileType && <span>{String(draft.targetFileType).toUpperCase()}</span>}
                {draft.targetUpdatedAt && <span>更新于 {formatDisplayDate(draft.targetUpdatedAt)}</span>}
              </div>
              <p>本次上传将为该文件创建新版本，并自动设为当前版本。</p>
            </div>
          ) : (
            <div className="fileUploadContextCard notice">
              <strong>上传完成后仍需显式绑定知识包</strong>
              <p>系统会创建 FileAsset 和初始 FileVersion；随后请在文件选择器中确认，上传不会自动把文件加入当前知识包。</p>
            </div>
          )}

          <div className="fileUploadPicker">
            <div className="fileUploadPickerText">
              <strong>{file ? file.name : '尚未选择文件'}</strong>
              <span>{file ? `${formatDisplayFileSize({ size: file.size, fileSize: file.size })} · ${file.type || '类型未识别'}` : '请选择一个本地文件；选择后仍可重新选择。'}</span>
            </div>
            <label className={`fileUploadChooseButton ${busy ? 'disabled' : ''}`}>
              {file ? '重新选择' : '选择文件'}
              <input type="file" disabled={busy} onChange={(event) => acceptSelectedUploadFile(event, onChange)} />
            </label>
          </div>

          <div className="fileUploadFormGrid">
            {!isNewVersion && (
              <label className="fileUploadField">
                <span>文件资产显示标题 <small>选填</small></span>
                <input value={draft.displayName} onChange={(event) => onChange('displayName', event.target.value)} placeholder="默认使用初始上传文件名" disabled={busy} />
              </label>
            )}
            <label className="fileUploadField">
              <span>文件说明 <small>选填</small></span>
              <input value={draft.description} onChange={(event) => onChange('description', event.target.value)} placeholder="简要说明文件用途" disabled={busy} />
            </label>
            {isNewVersion && (
              <label className="fileUploadField fullWidth">
                <span>版本变更说明 <small>选填</small></span>
                <textarea value={draft.changeLog} onChange={(event) => onChange('changeLog', event.target.value)} placeholder="说明本次版本的主要变化" disabled={busy} rows={3} />
              </label>
            )}
          </div>

          <div className={`fileUploadStatus ${error ? 'failed' : displayStage}`}>
            <span className="fileUploadStatusDot" aria-hidden="true" />
            <div><strong>{error ? FILE_UPLOAD_STAGE_LABELS.failed : FILE_UPLOAD_STAGE_LABELS[displayStage] ?? displayStage}</strong>{error && <p>{error}</p>}</div>
          </div>
        </div>

        <footer className="fileUploadFooter">
          <button type="button" className="fileUploadSecondaryButton" onClick={onCancel} disabled={busy}>取消</button>
          <button type="button" className="fileUploadPrimaryButton" onClick={() => onSubmit()} disabled={busy || !file}>
            {busy ? FILE_UPLOAD_STAGE_LABELS[stage] : '开始上传'}
          </button>
        </footer>
      </section>
    </div>
  )
}

export default function FileUploadModal(props) {
  const dialogRef = useRef(null)
  const returnFocusRef = useRef(null)
  const busy = isFileUploadBusy(props.stage)
  const busyRef = useRef(busy)
  const onCancelRef = useRef(props.onCancel)
  busyRef.current = busy
  onCancelRef.current = props.onCancel

  useEffect(() => {
    if (!props.open) return undefined
    returnFocusRef.current = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !busyRef.current) { event.preventDefault(); onCancelRef.current?.(); return }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = [...dialogRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
      if (!focusable.length) { event.preventDefault(); dialogRef.current.focus(); return }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      returnFocusRef.current?.focus?.()
    }
  }, [props.open])

  if (!props.open) return null
  const view = <FileUploadModalView {...props} dialogRef={dialogRef} />
  return typeof document === 'undefined' ? view : createPortal(view, document.body)
}
