/**
 * ------------------------------------------------------------------
 * File Name   : FileAssetSelectorModal.jsx
 * Module      : UI 组件
 * Description : 提供资料维护页选择已有文件资产的弹窗。
 * Responsibilities :
 *   - 展示 FileAsset 分页搜索结果。
 *   - 标记当前知识包已关联的文件资产。
 *   - 选择已有 FileAsset 后触发 PackageFile 关系创建。
 *
 * Dependencies :
 *   - fileUtils
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { formatDisplayDate, formatDisplayFileSize } from '../../utils/fileUtils.js'

export default function FileAssetSelectorModal({
  open,
  result,
  loading,
  error,
  bindingError,
  bindingLoading,
  deletingId,
  pendingAsset,
  search,
  page,
  linkedFileAssetIds,
  selectedFileAssetId,
  onSearchChange,
  onPageChange,
  onSelect,
  onConfirm,
  onDelete,
  onCancel,
}) {
  if (!open) return null

  const items = result?.items ?? []
  const total = result?.total ?? 0
  const pageSize = result?.pageSize ?? 8
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const selectedPendingAsset = Boolean(pendingAsset && selectedFileAssetId === pendingAsset.id)

  return (
    <div className="productModalBackdrop" role="presentation" onMouseDown={onCancel}>
      <section
        className="productModal fileAssetModal"
        role="dialog"
        aria-modal="true"
        aria-label="选择已有文件资产"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="sectionTitle compactTitle">
          <div>
            <p className="eyebrow">已有文件资产</p>
            <h2>添加已有文件</h2>
          </div>
          <div className="fileAssetSelectorActions fileAssetSelectorHeaderActions">
            <button type="button" onClick={onCancel} disabled={bindingLoading}>暂不加入</button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={!selectedFileAssetId || bindingLoading || (loading && !selectedPendingAsset)}
            >
              {bindingLoading ? '添加中…' : bindingError ? '重试加入知识包' : '添加到知识包'}
            </button>
          </div>
        </div>

        <div className="adminProductSearchBox">
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="搜索文件，如 BCC / 方案 / pdf / pptx"
            autoFocus
          />
        </div>

        <div className="fileAssetSelectorMeta">
          <span>共匹配 {total} 个文件资产</span>
          <span>已关联文件会自动禁用，避免重复添加；只有点击“添加到知识包”才会创建 PackageFile 关系。</span>
        </div>

        {error && <div className="errorNotice">{error}</div>}
        {pendingAsset && (
          <div className={bindingError ? 'errorNotice' : 'successNotice'}>
            <strong>{bindingError ? '文件已上传，但加入知识包失败。' : '文件已上传，等待加入知识包。'}</strong>
            <span>
              {pendingAsset.name || pendingAsset.originalFilename || pendingAsset.id}
              {bindingError ? `：${bindingError}` : '。如需加入当前知识包，请确认选择后点击“添加到知识包”。'}
            </span>
          </div>
        )}

        <div className="fileAssetSelectorList">
          {loading && <div className="productEmpty">正在加载文件资产...</div>}
          {!loading && items.length === 0 && (
            <div className="productEmpty">暂无匹配文件资产，请调整关键词。</div>
          )}
          {!loading && items.map((asset) => {
            const disabled = linkedFileAssetIds.has(asset.id)
            const active = selectedFileAssetId === asset.id

            return (
              <div key={asset.id} className={`fileAssetSelectorItem ${active ? 'active' : ''}`}>
                <button
                  type="button"
                  className="fileAssetSelectorItemSelect"
                  onClick={() => !disabled && onSelect(asset.id)}
                  disabled={disabled || bindingLoading || deletingId === asset.id}
                >
                <div>
                  <strong>{asset.name}</strong>
                  <small>{asset.originalFilename || asset.id}</small>
                  <div className="adminProductBadges">
                    <span>{asset.extension || asset.format || 'file'}</span>
                    <span>{formatDisplayFileSize(asset)}</span>
                    <span>{asset.status || 'unknown'}</span>
                    {disabled && <span>已关联</span>}
                  </div>
                </div>
                <small>{formatDisplayDate(asset.updatedAt)}</small>
                </button>
                <button
                  type="button"
                  className="fileAssetSelectorDelete"
                  onClick={(event) => {
                    event.stopPropagation()
                    onDelete(asset)
                  }}
                  disabled={bindingLoading || deletingId === asset.id}
                  aria-label={`删除文件资产 ${asset.name || asset.originalFilename || asset.id}`}
                >
                  {deletingId === asset.id ? '删除中…' : '删除'}
                </button>
              </div>
            )
          })}
        </div>

        <div className="fileAssetSelectorFooter">
          <div className="fileAssetPager">
            <button
              type="button"
              onClick={() => onPageChange(Math.max(1, page - 1))}
              disabled={page <= 1 || loading}
            >
              上一页
            </button>
            <span>{page} / {totalPages}</span>
            <button
              type="button"
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages || loading}
            >
              下一页
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
