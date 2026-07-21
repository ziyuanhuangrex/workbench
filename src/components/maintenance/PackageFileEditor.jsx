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
import { formatDisplayDate, formatDisplayFileSize, getFileSourceLabel } from '../../utils/fileUtils.js'
import FileAssetCreateModal from './FileAssetCreateModal.jsx'
import FileAssetSelectorModal from './FileAssetSelectorModal.jsx'
import FileUploadModal from './FileUploadModal.jsx'

export default function PackageFileEditor({
  isPackageSaved,
  editingPackage,
  expandedVersionFileId,
  selectedPackage,
  selectedPackageId,
  editingFileId,
  fileDraft,
  fileAssetError,
  fileAssetLoading,
  fileAssetPage,
  fileAssetResult,
  fileAssetSearch,
  fileAssetSelectorOpen,
  fileAssetBindingError,
  pendingFileAssetToBind,
  fileAssetCreateDraft,
  fileAssetCreateError,
  fileAssetCreateLoading,
  fileAssetCreateOpen,
  fileUploadDraft,
  fileUploadError,
  fileUploadOpen,
  fileUploadStage,
  fileVersionError,
  fileVersionLoadingAssetId,
  fileVersionsByAsset,
  onBackToBasic,
  onNewFileDraft,
  onAddFile,
  onCloseFileAssetCreate,
  onCloseFileUpload,
  onCloseFileAssetSelector,
  onConfirmFileAssetSelection,
  onCreateFileAsset,
  onFileAssetCreateFieldChange,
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
  onOpenFileAssetCreate,
  onOpenFileUpload,
  onSetFileAssetPage,
  onSetCurrentFileVersion,
  onSelectFileAsset,
  onToggleFileVersions,
  onUploadFileAsset,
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
          {isApiMode && !editingFileId ? (
            <>
              <button type="button" onClick={onOpenFileUpload}>上传新文件</button>
              <button type="button" onClick={onOpenFileAssetSelector}>添加已有文件</button>
            </>
          ) : (
            <>
              <button type="button" onClick={onNewFileDraft}>新建文件草稿</button>
              <button type="button" onClick={onAddFile}>
                {editingFileId ? '保存关系信息' : isApiMode ? '新增元数据关系' : '新增包内文件'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="fileModeNotice" role="note">
        {isApiMode
          ? '当前为 API 模式：请使用“上传新文件”进行真实服务器上传；“新增元数据关系/添加已有文件”只维护 FileAsset 与知识包关系。'
          : '当前为 localStorage 模式：“新增包内文件/选择文件”仅记录元数据或外部链接，不会上传到服务器，也不会生成真实 FileVersion。若需 Stage 38 版本管理，请设置 VITE_DATA_SOURCE=api 后重启前端。'}
      </div>

      <div className="packageFileRows">
        {editingPackage.documents.map((document, index) => {
          const fileAssetId = document.fileAssetId ?? document.id
          const isExpanded = expandedVersionFileId === fileAssetId
          const versions = fileVersionsByAsset?.[fileAssetId] ?? []

          return (
            <div key={document.id} className="packageFileRowStack">
              <div className="packageFileRow">
                <div>
                  <span>{document.title ?? document.name}</span>
                  <small>
                    {document.format || '未填写格式'} / {formatDisplayFileSize(document)} / {getFileSourceLabel(document.url, document.fileSource)}
                  </small>
                  <small>{formatDisplayDate(document.lastModified ?? document.updatedAt)} / {document.status}</small>
                  <small className="fileUrlText">{document.url || '未配置 URL'}</small>
                  {document.description && <small className="fileUrlText">描述：{document.description}</small>}
                  {document.tags?.length > 0 && (
                    <div className="adminProductBadges fileTagLine">
                      {document.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  )}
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
                    <button type="button" onClick={() => onPreviewFile(document)}>预览</button>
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
                  <button type="button" onClick={() => onEditFile(document)}>编辑</button>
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
                              <button type="button" onClick={() => onPreviewFileVersion(document, version)}>预览</button>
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

      <section className="fileDraftPanel">
        <div className="sectionTitle compactTitle">
          <div>
            <p className="eyebrow">文件信息</p>
            <h2>{editingFileId ? '编辑包内文件关系' : isApiMode ? '新增元数据关系' : '新增包内文件元数据'}</h2>
          </div>
          <span>{editingFileId ? '正在编辑' : `绑定到 ${selectedPackageId}`}</span>
        </div>

        <div className="formGrid">
          <label>
            文件资产 ID
            <input
              value={fileDraft.fileAssetId}
              onChange={(event) => onFileFieldChange('fileAssetId', event.target.value)}
              placeholder={isApiMode ? '通过“添加已有文件”自动选择；真实上传请点击顶部“上传新文件”' : '本地模式自动生成或手动填写'}
              readOnly={isApiMode}
            />
          </label>
          <label>
            文件标题
            <input
              value={fileDraft.title}
              onChange={(event) => {
                onFileFieldChange('title', event.target.value)
                onFileFieldChange('name', event.target.value)
              }}
              placeholder="PPT / PDF / API 文档标题"
            />
          </label>
          <label>
            文件格式
            <input
              value={fileDraft.format}
              onChange={(event) => onFileFieldChange('format', event.target.value)}
              placeholder="pptx / pdf / docx / xlsx / api / video"
            />
          </label>
        </div>

        <label>
          文件描述
          <textarea
            value={fileDraft.description}
            onChange={(event) => onFileFieldChange('description', event.target.value)}
            placeholder="说明该文件的适用场景、内容摘要或使用注意事项"
          />
        </label>

        <label>
          文件标签
          <input
            value={fileDraft.tags}
            onChange={(event) => onFileFieldChange('tags', event.target.value)}
            placeholder="多个标签用逗号分隔，例如 方案PPT、报价、验收"
          />
        </label>

        <label>
          文件 URL
          <input
            value={fileDraft.url}
            onChange={(event) => onFileFieldChange('url', event.target.value)}
            placeholder="https://intranet.example.com/file"
          />
        </label>

        <div className="formGrid">
          <label>
            文件来源
            <input value={getFileSourceLabel(fileDraft.url, fileDraft.fileSource)} readOnly />
          </label>
          <label>
            权限等级
            <select defaultValue="department" disabled>
              <option value="department">部门可见</option>
            </select>
          </label>
        </div>

        <div className="formGrid">
          <label>
            负责人
            <input
              value={fileDraft.owner}
              onChange={(event) => onFileFieldChange('owner', event.target.value)}
              placeholder="文件负责人"
            />
          </label>
          <label>
            更新时间
            <input
              type="date"
              value={fileDraft.updatedAt}
              onChange={(event) => onFileFieldChange('updatedAt', event.target.value)}
            />
          </label>
        </div>

        <div className="formGrid">
          <label>
            状态
            <select
              value={fileDraft.status}
              onChange={(event) => onFileFieldChange('status', event.target.value)}
            >
              <option value="active">active</option>
              <option value="archived">archived</option>
              <option value="backup">backup</option>
            </select>
          </label>
          <label>
            选择资料
            {isApiMode ? (
              <div className="localFilePicker">
                <span>真实文件上传请使用顶部“上传新文件”，或在文件卡片点击“上传新版本/上传首个真实版本”。此表单只维护元数据关系。</span>
              </div>
            ) : appConfig.enableUpload ? (
              <div className="localFilePicker">
                <label className="localFileButton">
                  选择文件
                  <input
                    type="file"
                    multiple
                    onChange={(event) => {
                      onLocalFileSelect(event.target.files)
                      event.target.value = ''
                    }}
                  />
                </label>
                <span>{fileDraft.title || '仅提取本地文件名、大小、格式等元数据，不会上传到服务器'}</span>
              </div>
            ) : (
              <div className="localFilePicker">
                <span>当前环境暂未开放本地文件选择</span>
              </div>
            )}
          </label>
        </div>
      </section>

      <FileAssetSelectorModal
        open={fileAssetSelectorOpen}
        result={fileAssetResult}
        loading={fileAssetLoading}
        error={fileAssetError}
        bindingError={fileAssetBindingError}
        pendingAsset={pendingFileAssetToBind}
        search={fileAssetSearch}
        page={fileAssetPage}
        linkedFileAssetIds={new Set(editingPackage.documents.map((document) => document.fileAssetId).filter(Boolean))}
        selectedFileAssetId={selectedFileAssetId}
        onSearchChange={onFileAssetSearchChange}
        onPageChange={onSetFileAssetPage}
        onSelect={onSelectFileAsset}
        onConfirm={onConfirmFileAssetSelection}
        onCreateNew={onOpenFileAssetCreate}
        onCancel={onCloseFileAssetSelector}
      />
      <FileAssetCreateModal
        open={fileAssetCreateOpen}
        draft={fileAssetCreateDraft}
        error={fileAssetCreateError}
        loading={fileAssetCreateLoading}
        onChange={onFileAssetCreateFieldChange}
        onSubmit={onCreateFileAsset}
        onCancel={onCloseFileAssetCreate}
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
    </section>
  )
}
