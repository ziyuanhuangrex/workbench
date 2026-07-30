import { formatDisplayDate } from '../../utils/fileUtils.js'

export default function PackageFileMetadataModal({
  open,
  packageName,
  file,
  fileSource,
  draft,
  configured,
  loading,
  error,
  onChange,
  onSubmit,
  onCancel,
}) {
  if (!open || !file) return null

  const fileName = file.currentFileName || file.currentVersion?.originalFilename || file.fileAsset?.originalFilename || file.originalFilename || file.name || file.title || '未命名文件'
  const searchTitle = file.searchTitle?.trim()
  const showSearchTitle = Boolean(searchTitle && searchTitle !== fileName)
  const format = file.currentVersion?.extension || file.format || file.extension || 'file'
  const owner = file.fileAsset?.owner || file.owner || '未填写'
  const status = file.fileAsset?.status || file.status || '未填写'
  const updatedAt = file.fileAsset?.updatedAt || file.updatedAt

  return (
    <div className="fileUploadOverlay" role="presentation" onMouseDown={onCancel}>
      <section
        className="fileUploadDialog fileMetadataDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="file-metadata-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="fileUploadHeader">
          <div>
            <p className="eyebrow">可选检索信息</p>
            <h2 id="file-metadata-title">{configured ? '编辑检索元数据' : '配置检索元数据'}</h2>
            <p>这里只配置当前知识包下该文件的检索信息，不影响文件归属和原始文件内容。</p>
          </div>
          <button type="button" className="fileUploadCloseButton" onClick={onCancel} disabled={loading} aria-label="关闭">×</button>
        </header>

        <div className="fileUploadBody">
          <div className="fileMetadataContext" role="status">
            <strong>所属知识包：{packageName || '未命名知识包'}</strong>
            <span>当前文件：{fileName}</span>
            {showSearchTitle && <span>当前检索标题：{searchTitle}</span>}
            <span>文件格式：{format}</span>
          </div>

          <div className="fileMetadataReadOnlyGrid">
            <label>文件来源<input value={fileSource || '未标明'} readOnly /></label>
            <label>负责人<input value={owner} readOnly /></label>
            <label>文件状态<input value={status} readOnly /></label>
            <label>更新时间<input value={formatDisplayDate(updatedAt)} readOnly /></label>
            <label>访问权限<input value="按现有文件权限策略控制" readOnly /></label>
          </div>

          <div className="fileMetadataBoundary" role="note">
            原始文件名、格式、存储位置、SHA-256 和版本属于文件资产，只读且不会被此窗口修改。
          </div>

          {error && <div className="errorNotice" role="alert">{error}</div>}

          <label>
            检索标题
            <input
              value={draft.searchTitle ?? ''}
              maxLength={255}
              onChange={(event) => onChange('searchTitle', event.target.value)}
              placeholder={fileName}
              autoFocus
            />
          </label>

          <label>
            检索描述
            <textarea
              value={draft.searchDescription ?? ''}
              maxLength={1000}
              onChange={(event) => onChange('searchDescription', event.target.value)}
              placeholder="说明适用场景、内容摘要或检索线索"
            />
          </label>

          <label>
            检索标签
            <input
              value={draft.tags ?? ''}
              onChange={(event) => onChange('tags', event.target.value)}
              placeholder="多个标签用逗号分隔，每个标签不超过 64 个字符"
            />
          </label>
        </div>

        <footer className="fileMetadataFooter">
          <span>检索元数据可留空；取消不会提交任何修改。</span>
          <div className="fileAssetSelectorActions">
            <button type="button" onClick={onCancel} disabled={loading}>取消</button>
            <button type="button" onClick={onSubmit} disabled={loading}>
              {loading ? '保存中…' : configured ? '保存修改' : '保存元数据'}
            </button>
          </div>
        </footer>
      </section>
    </div>
  )
}
