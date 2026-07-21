/**
 * ------------------------------------------------------------------
 * File Name   : FileUploadModal.jsx
 * Module      : UI Component
 * Description : 渲染包内文件管理中的单文件真实上传弹窗。
 * Responsibilities :
 *   - 收集本地单文件和显示信息。
 *   - 展示上传阶段状态和错误。
 *   - 新文件上传完成后进入 FileAsset 选择器，由用户显式确认后再创建 PackageFile 关系。
 *   - 已有 FileAsset 上传完成后创建 FileVersion，并自动设为 current version。
 *
 * Dependencies :
 *   - fileUtils
 *
 * Future :
 *   - 可扩展上传取消、分片上传和直传对象存储。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { formatDisplayFileSize } from '../../utils/fileUtils.js'

const stageLabels = {
  idle: '待上传',
  initializing: '正在初始化',
  uploading: '正在上传',
  completing: '正在确认',
  completed: '上传完成',
  failed: '上传失败',
}

export default function FileUploadModal({
  open,
  draft,
  error,
  stage,
  onChange,
  onSubmit,
  onCancel,
}) {
  if (!open) return null

  const busy = ['initializing', 'uploading', 'completing'].includes(stage)
  const file = draft.file

  return (
    <div className="modalBackdrop nestedModalBackdrop" role="presentation" onClick={busy ? undefined : onCancel}>
      <section className="modalPanel fileAssetCreateModal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="modalHeader">
          <div>
            <p className="eyebrow">Upload File</p>
            <h2>{draft.targetFileAssetId ? '上传新版本' : '上传新文件'}</h2>
          </div>
          <button type="button" onClick={onCancel} disabled={busy}>关闭</button>
        </div>

        <div className="formGrid">
          <label>
            选择文件
            <div className="localFilePicker">
              <label className="localFileButton">
                选择文件
                <input
                  type="file"
                  onChange={(event) => {
                    onChange('file', event.target.files?.[0] ?? null)
                    event.target.value = ''
                  }}
                  disabled={busy}
                />
              </label>
              <span>{file?.name || '未选择任何文件'}</span>
            </div>
          </label>
          <label>
            上传状态
            <input value={stageLabels[stage] ?? stage} readOnly />
          </label>
        </div>

        {file && (
          <div className="uploadFileSummary">
            <span>文件名：{file.name}</span>
            <span>大小：{formatDisplayFileSize({ size: file.size, fileSize: file.size })}</span>
            <span>MIME：{file.type || '未识别'}</span>
          </div>
        )}

        {draft.targetFileAssetId && (
          <div className="uploadFileSummary">
            <span>目标文件资产：{draft.targetFileName || draft.targetFileAssetId}</span>
          </div>
        )}

        <div className="formGrid">
          <label>
            显示名称
            <input
              value={draft.displayName}
              onChange={(event) => onChange('displayName', event.target.value)}
              placeholder="默认使用原始文件名"
              disabled={busy}
            />
          </label>
          <label>
            文件说明
            <input
              value={draft.description}
              onChange={(event) => onChange('description', event.target.value)}
              placeholder="说明文件用途，可选"
              disabled={busy}
            />
          </label>
        </div>

        {draft.targetFileAssetId && (
          <label>
            版本变更说明
            <input
              value={draft.changeLog}
              onChange={(event) => onChange('changeLog', event.target.value)}
              placeholder="说明本次新版本的变化"
              disabled={busy}
            />
          </label>
        )}

        <p className="fileAssetCreateHint">
          {draft.targetFileAssetId
            ? '上传完成后会生成新的 FileVersion，并自动设为该文件资产的当前版本。'
            : '上传完成后会创建 FileAsset 和初始 FileVersion；请在选择器中确认后再添加到当前知识包。'}
        </p>

        {error && <div className="formError">{error}</div>}

        <div className="modalActions">
          <button type="button" className="secondaryButton" onClick={onCancel} disabled={busy}>取消</button>
          <button type="button" onClick={onSubmit} disabled={busy}>
            {busy ? '处理中...' : '开始上传'}
          </button>
        </div>
      </section>
    </div>
  )
}
