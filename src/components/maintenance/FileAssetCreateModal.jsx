/**
 * ------------------------------------------------------------------
 * File Name   : FileAssetCreateModal.jsx
 * Module      : UI 组件
 * Description : 渲染 FileAsset 元数据创建弹窗。
 * Responsibilities :
 *   - 收集 FileAsset 基础元数据。
 *   - 展示创建校验与后端错误。
 *   - 阻止重复提交并保持取消不产生副作用。
 *
 * Dependencies :
 *   - None
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export default function FileAssetCreateModal({
  open,
  draft,
  error,
  loading,
  onChange,
  onSubmit,
  onCancel,
}) {
  if (!open) return null

  return (
    <div className="productModalBackdrop nestedModalBackdrop" role="presentation" onMouseDown={onCancel}>
      <section
        className="productModal fileAssetCreateModal"
        role="dialog"
        aria-modal="true"
        aria-label="新建文件资产"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="sectionTitle compactTitle">
          <div>
            <p className="eyebrow">FileAsset 元数据</p>
            <h2>新建文件资产</h2>
          </div>
          <button type="button" onClick={onCancel} disabled={loading}>关闭</button>
        </div>

        {error && <div className="errorNotice">{error}</div>}

        <div className="formGrid">
          <label>
            文件显示名称
            <input
              value={draft.name}
              onChange={(event) => onChange('name', event.target.value)}
              placeholder="例如 BCC 产品介绍"
              maxLength={160}
              required
            />
          </label>
          <label>
            原始文件名
            <input
              value={draft.originalFilename}
              onChange={(event) => onChange('originalFilename', event.target.value)}
              placeholder="例如 BCC产品介绍.pdf"
              maxLength={255}
              required
            />
          </label>
        </div>

        <div className="formGrid">
          <label>
            扩展名
            <input
              value={draft.extension}
              onChange={(event) => onChange('extension', event.target.value)}
              placeholder="pdf / pptx / docx / xlsx"
              maxLength={32}
              required
            />
          </label>
          <label>
            MIME 类型
            <input
              value={draft.mimeType}
              onChange={(event) => onChange('mimeType', event.target.value)}
              placeholder="application/pdf"
              maxLength={120}
              required
            />
          </label>
        </div>

        <div className="formGrid">
          <label>
            文件大小（字节）
            <input
              type="number"
              min="0"
              max="2147483647"
              value={draft.size}
              onChange={(event) => onChange('size', event.target.value)}
              placeholder="0"
              required
            />
          </label>
          <label>
            负责人
            <input
              value={draft.owner}
              onChange={(event) => onChange('owner', event.target.value)}
              placeholder="制造解决方案组"
              maxLength={120}
              required
            />
          </label>
        </div>

        <div className="formGrid">
          <label>
            状态
            <select value={draft.status} onChange={(event) => onChange('status', event.target.value)}>
              <option value="ACTIVE">ACTIVE</option>
              <option value="ARCHIVED">ARCHIVED</option>
              <option value="DISABLED">DISABLED</option>
            </select>
          </label>
          <label>
            是否启用
            <select value={String(draft.isEnabled)} onChange={(event) => onChange('isEnabled', event.target.value === 'true')}>
              <option value="true">启用</option>
              <option value="false">停用</option>
            </select>
          </label>
        </div>

        <label>
          文件说明
          <textarea
            value={draft.description}
            onChange={(event) => onChange('description', event.target.value)}
            placeholder="说明该文件资产的用途。当前仅登记元数据，不上传文件内容。"
            maxLength={1000}
          />
        </label>

        <div className="localUploadBox">
          <strong>当前阶段仅创建 FileAsset 元数据</strong>
          <span>不会上传二进制文件，不会创建 FileVersion，也不会自动加入知识包。创建后仍需点击“添加到知识包”。</span>
        </div>

        <div className="fileAssetSelectorFooter">
          <span className="fileAssetCreateHint">storageType / storageKey 将由系统生成 metadata-only 值。</span>
          <div className="fileAssetSelectorActions">
            <button type="button" onClick={onCancel} disabled={loading}>取消</button>
            <button type="button" onClick={onSubmit} disabled={loading}>
              {loading ? '创建中...' : '创建文件资产'}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
