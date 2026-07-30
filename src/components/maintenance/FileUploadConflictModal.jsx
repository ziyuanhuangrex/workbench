import { formatDisplayDate, formatDisplayFileSize } from '../../utils/fileUtils.js'

export default function FileUploadConflictModal({
  conflict,
  selectedFileAssetId,
  loading,
  onSelect,
  onIgnore,
  onReplace,
}) {
  if (!conflict) return null

  const candidates = conflict.candidates ?? []

  return (
    <div className="productModalBackdrop nestedModalBackdrop" role="presentation">
      <section className="productModal fileUploadConflictModal" role="dialog" aria-modal="true" aria-label="发现同名同类型文件">
        <div className="sectionTitle compactTitle">
          <div>
            <p className="eyebrow">上传冲突</p>
            <h2>发现同名同类型文件</h2>
          </div>
        </div>

        <div className="uploadFileSummary">
          <span>本次文件：{conflict.originalFilename}</span>
          <span>{conflict.mimeType || '未知类型'}</span>
          <span>{formatDisplayFileSize({ size: conflict.size })}</span>
        </div>

        <div className="fileUploadConflictCandidates">
          {candidates.map((candidate) => (
            <label key={candidate.fileAssetId} className={selectedFileAssetId === candidate.fileAssetId ? 'active' : ''}>
              <input
                className="fileUploadConflictRadio"
                type="radio"
                name="file-upload-conflict-target"
                value={candidate.fileAssetId}
                checked={selectedFileAssetId === candidate.fileAssetId}
                onChange={() => onSelect(candidate.fileAssetId)}
                disabled={loading}
              />
              <span className="fileUploadConflictCandidateContent">
                <strong>{candidate.currentFileName}</strong>
                <small>类型：{candidate.extension}　大小：{formatDisplayFileSize(candidate)}　更新于：{formatDisplayDate(candidate.updatedAt)}</small>
                <small>版本数：{candidate.versionCount}　关联知识包：{candidate.packageFileCount}</small>
                <small className="fileUploadConflictMime">MIME：{candidate.mimeType || '未知'}</small>
              </span>
            </label>
          ))}
        </div>

        {candidates.length > 1 && !selectedFileAssetId && (
          <div className="fileModeNotice">检测到多个历史重复资产，请明确选择要替换的 FileAsset。</div>
        )}

        <div className="fileAssetSelectorActions fileUploadConflictActions">
          <button type="button" onClick={onIgnore} disabled={loading}>忽略并继续上传</button>
          <button type="button" onClick={onReplace} disabled={!selectedFileAssetId || loading}>
            {loading ? '替换中…' : '替换现有文件'}
          </button>
        </div>
      </section>
    </div>
  )
}
