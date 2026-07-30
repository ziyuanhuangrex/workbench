/**
 * ------------------------------------------------------------------
 * File Name   : PackageFileEditor.jsx
 * Module      : UI 组件
 * Description : 渲染资料维护详情中的包内文件管理 Tab。
 * Responsibilities :
 *   - 展示当前知识包的包内文件列表。
 *   - 提供元数据维护、真实上传新文件、上传新版本、移除和排序入口。
 *   - 在 API/localStorage 模式下展示不同能力边界，避免将本地选择误认为服务器上传。
 *
 * Dependencies :
 *   - fileUtils
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { appConfig } from '../../config/appConfig.js'
import { getFilePreviewKey } from '../../utils/documentViewUtils.js'
import { formatDisplayDate, formatDisplayFileSize, getFileSourceLabel } from '../../utils/fileUtils.js'
import FileAssetSelectorModal from './FileAssetSelectorModal.jsx'
import FileUploadModal from './FileUploadModal.jsx'
import FileUploadConflictModal from './FileUploadConflictModal.jsx'
import PackageFileMetadataModal from './PackageFileMetadataModal.jsx'

export default function PackageFileEditor({
  isPackageSaved,
  editingPackage,
  expandedVersionFileId,
  selectedPackage,
  selectedPackageId,
  editingFileId,
  fileDraft,
  fileSaveLoading,
  fileSaveError,
  fileAssetError,
  fileAssetLoading,
  fileAssetPage,
  fileAssetResult,
  fileAssetSearch,
  fileAssetSelectorOpen,
  fileAssetBindingError,
  fileAssetBindingLoading,
  fileAssetDeletingId,
  pendingFileAssetToBind,
  fileUploadDraft,
  fileUploadError,
  fileUploadOpen,
  fileUploadStage,
  fileUploadConflict,
  fileUploadConflictTargetId,
  fileVersionError,
  fileVersionLoadingAssetId,
  fileVersionsByAsset,
  previewPendingKey,
  onBackToBasic,
  onAddFile,
  onCloseFileMetadata,
  onCloseFileAssetCreate,
  onCloseFileUpload,
  onCloseFileAssetSelector,
  onConfirmFileAssetSelection,
  onDeleteFileAsset,
  onFileAssetSearchChange,
  onFileUploadFieldChange,
  onMoveFile,
  onEditFile,
  onDownloadFile,
  onDownloadFileVersion,
  onPreviewFile,
  onPreviewFileVersion,
  onRemoveFile,
  onFileFieldChange,
  onLocalFileSelect,
  onOpenFileAssetSelector,
  onOpenFileUpload,
  onSetFileAssetPage,
  onSetCurrentFileVersion,
  onSelectFileAsset,
  onToggleFileVersions,
  onUploadFileAsset,
  onIgnoreFileUploadConflict,
  onReplaceFileUploadConflict,
  onSelectFileUploadConflictTarget,
  canDownloadFile,
  canPreviewFile,
  selectedFileAssetId,
}) {
  const isApiMode = appConfig.dataSource === 'api'

  if (!isPackageSaved) {
    return (
      <section className="maintenanceTabPanel packageFileEditor">
        <div className="lockedFilePanel">
          <strong>包内文件暂不可维护</strong>
          <span>请先保存知识包基础信息，再上传包内文件。</span>
          <button type="button" onClick={onBackToBasic}>返回基础信息</button>
        </div>
      </section>
    )
  }

  return (
    <section className="maintenanceTabPanel packageFileEditor">
      <div className="filePanelHeader">
        <div>
          <p className="eyebrow">即将上传至：{editingPackage.name || selectedPackage?.name}</p>
          <h2>{editingPackage.name || selectedPackage?.name} · 包内文件</h2>
        </div>
        <div className="filePanelActions">
          {isApiMode ? (
            <>
              <button type="button" onClick={() => onOpenFileUpload()}>上传新文件</button>
              <button type="button" onClick={onOpenFileAssetSelector}>添加已有文件</button>
            </>
          ) : (
            appConfig.enableUpload ? (
              <label className="localFileButton">
                选择本地文件
                <input
                  type="file"
                  multiple
                  onChange={(event) => {
                    onLocalFileSelect(event.target.files)
                    event.target.value = ''
                  }}
                />
              </label>
            ) : null
          )}
        </div>
      </div>

      <div className="fileModeNotice" role="note">
        {isApiMode
          ? '“上传新文件”创建真实文件资产；“添加已有文件”只建立文件归属。检索元数据可在具体文件卡片中单独配置。'
          : '当前为 localStorage 模式：“选择本地文件”只登记文件元数据，不会上传到服务器，也不会生成真实 FileVersion。若需服务器文件资产和版本管理，请使用 API 模式。'}
      </div>

      <div className="packageFileRows">
        {editingPackage.documents.map((document, index) => {
          const fileAssetId = document.fileAssetId ?? document.id
          const isExpanded = expandedVersionFileId === fileAssetId
          const versions = fileVersionsByAsset?.[fileAssetId] ?? []
          const searchTitle = document.searchTitle?.trim()
          const currentFileName = document.currentFileName
            || document.currentVersion?.originalFilename
            || document.fileAsset?.originalFilename
            || document.originalFilename
            || document.name
            || document.title
            || '未命名文件'
          const assetDisplayTitle = document.assetDisplayTitle || document.fileAsset?.name || ''
          const showSearchTitle = Boolean(searchTitle && searchTitle !== currentFileName)
          const showHistoricalAssetTitle = Boolean(assetDisplayTitle && assetDisplayTitle !== currentFileName)

          return (
            <div key={document.id} className="packageFileRowStack">
              <div className="packageFileRow">
                <div className="packageFileIdentity">
                  {showSearchTitle && <span><b>检索标题：</b>{searchTitle}</span>}
                  <span><b>当前文件：</b>{currentFileName}</span>
                  {showHistoricalAssetTitle && <small><b>文件资产显示标题（历史）：</b>{assetDisplayTitle}</small>}
                  <small><b>当前文件格式：</b>{document.format || '未填写'}</small>
                  <small><b>当前文件大小：</b>{formatDisplayFileSize(document)}</small>
                  <small><b>当前文件状态：</b>{document.status || '未填写'}</small>
                  <small>
                    {getFileSourceLabel(document.url, document.fileSource)} / {formatDisplayDate(document.lastModified ?? document.updatedAt)}
                  </small>
                  {!isApiMode && <small className="fileUrlText">{document.url || '未配置外部链接'}</small>}
                  {document.description && <small className="fileUrlText"><b>检索描述：</b>{document.description}</small>}
                  {document.tags?.length > 0 && (
                    <div className="fileTagLine">
                      <small><b>检索标签：</b></small>
                      <div className="adminProductBadges">
                        {document.tags.map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {document.hasSearchMetadata
                    ? <small>已配置检索元数据</small>
                    : <small>尚未配置检索元数据，不影响文件归属</small>}
                </div>
                <div className="packageFileActions">
                  <button
                    type="button"
                    onClick={() => onMoveFile(document.id, -1)}
                    disabled={index === 0}
                  >
                    上移
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveFile(document.id, 1)}
                    disabled={index === editingPackage.documents.length - 1}
                  >
                    下移
                  </button>
                  {canPreviewFile?.(document) && (
                    <button
                      type="button"
                      disabled={previewPendingKey === getFilePreviewKey(document)}
                      onClick={() => onPreviewFile(document)}
                    >
                      {previewPendingKey === getFilePreviewKey(document) ? '预览中...' : '预览'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDownloadFile(document)}
                    disabled={!canDownloadFile?.(document)}
                    title={canDownloadFile?.(document) ? '下载文件' : '文件内容尚未上传到服务器'}
                  >
                    下载
                  </button>
                  {isApiMode && (
                    <>
                      <button type="button" onClick={() => onOpenFileUpload(document)}>
                        {document.storageStatus === 'metadata-only' || !document.currentVersion ? '上传首个真实版本' : '上传新版本'}
                      </button>
                      <button type="button" onClick={() => onToggleFileVersions(document)}>
                        {isExpanded ? '收起版本' : '版本'}
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => onEditFile(document)}>
                    {document.hasSearchMetadata ? '编辑检索元数据' : '配置检索元数据'}
                  </button>
                  <button type="button" onClick={() => onRemoveFile(document.id)}>移除</button>
                </div>
              </div>

              {isExpanded && (
                <div className="fileVersionPanel">
                  <div className="fileVersionPanelHeader">
                    <strong>文件版本</strong>
                    {fileVersionLoadingAssetId === fileAssetId && <span>加载中...</span>}
                    {fileVersionError && <span className="formError">{fileVersionError}</span>}
                  </div>
                  {versions.length > 0 ? (
                    <div className="fileVersionList">
                      {versions.map((version) => (
                        <div key={version.id} className={`fileVersionItem ${version.isCurrent ? 'active' : ''}`}>
                          <div>
                            <strong>v{version.versionNumber}</strong>
                            <span>{version.originalFilename || document.originalFilename || document.name}</span>
                            <small>
                              {version.extension || 'file'} / {formatDisplayFileSize(version)} / {formatDisplayDate(version.createdAt)}
                              {version.isCurrent ? ' / 当前版本' : ''}
                            </small>
                            {version.changeLog && <small className="fileUrlText">变更说明：{version.changeLog}</small>}
                          </div>
                          <div className="packageFileActions">
                            {canPreviewFile?.({ ...document, ...version }) && (
                              <button
                                type="button"
                                disabled={previewPendingKey === getFilePreviewKey(document, version)}
                                onClick={() => onPreviewFileVersion(document, version)}
                              >
                                {previewPendingKey === getFilePreviewKey(document, version) ? '预览中...' : '预览'}
                              </button>
                            )}
                            <button type="button" onClick={() => onDownloadFileVersion(document, version)}>下载</button>
                            {!version.isCurrent && (
                              <button type="button" onClick={() => onSetCurrentFileVersion(document, version)}>设为当前</button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="productEmpty">暂无历史版本。</div>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {editingPackage.documents.length === 0 && (
          <div className="productEmpty">
            {isApiMode ? '当前知识包暂无文件，可点击“上传新文件”上传真实文件，或点击“添加已有文件”绑定已有 FileAsset。' : '当前知识包暂无文件；localStorage 模式只能新增元数据/外部链接，不能进行真实上传。'}
          </div>
        )}
      </div>

      <PackageFileMetadataModal
        open={Boolean(editingFileId)}
        packageName={editingPackage.name || selectedPackage?.name}
        file={editingPackage.documents.find((document) => document.id === editingFileId)}
        fileSource={isApiMode
          ? '服务器文件资产'
          : getFileSourceLabel(
              editingPackage.documents.find((document) => document.id === editingFileId)?.url,
              editingPackage.documents.find((document) => document.id === editingFileId)?.fileSource,
            )}
        draft={fileDraft}
        configured={Boolean(editingPackage.documents.find((document) => document.id === editingFileId)?.hasSearchMetadata)}
        loading={fileSaveLoading}
        error={fileSaveError}
        onChange={onFileFieldChange}
        onSubmit={onAddFile}
        onCancel={onCloseFileMetadata}
      />

      <FileAssetSelectorModal
        open={fileAssetSelectorOpen}
        result={fileAssetResult}
        loading={fileAssetLoading}
        error={fileAssetError}
        bindingError={fileAssetBindingError}
        bindingLoading={fileAssetBindingLoading}
        deletingId={fileAssetDeletingId}
        pendingAsset={pendingFileAssetToBind}
        search={fileAssetSearch}
        page={fileAssetPage}
        linkedFileAssetIds={new Set(editingPackage.documents.map((document) => document.fileAssetId).filter(Boolean))}
        selectedFileAssetId={selectedFileAssetId}
        onSearchChange={onFileAssetSearchChange}
        onPageChange={onSetFileAssetPage}
        onSelect={onSelectFileAsset}
        onConfirm={onConfirmFileAssetSelection}
        onDelete={onDeleteFileAsset}
        onCancel={onCloseFileAssetSelector}
      />
      <FileUploadModal
        open={fileUploadOpen}
        draft={fileUploadDraft}
        error={fileUploadError}
        stage={fileUploadStage}
        onChange={onFileUploadFieldChange}
        onSubmit={onUploadFileAsset}
        onCancel={onCloseFileUpload}
      />
      <FileUploadConflictModal
        conflict={fileUploadConflict}
        selectedFileAssetId={fileUploadConflictTargetId}
        loading={['initializing', 'uploading', 'completing'].includes(fileUploadStage)}
        onSelect={onSelectFileUploadConflictTarget}
        onIgnore={onIgnoreFileUploadConflict}
        onReplace={onReplaceFileUploadConflict}
      />
    </section>
  )
}
