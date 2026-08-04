/**
 * ------------------------------------------------------------------
 * File Name   : MaintenanceEditor.jsx
 * Module      : UI 组件
 * Description : 组合知识包详情页的基础信息和包内文件两个 Tab。
 * Responsibilities :
 *   - 展示当前正在维护的知识包上下文。
 *   - 渲染基础信息表单。
 *   - 按 Tab 切换包内文件管理区。
 *
 * Dependencies :
 *   - ProductPicker
 *   - PackageFileEditor
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import PackageFileEditor from './PackageFileEditor.jsx'
import ProductPicker from './ProductPicker.jsx'

export default function MaintenanceEditor(props) {
  const {
    activeAdminTab,
    availableWorkflowTasks,
    currentScene,
    currentWorkflowStage,
    currentWorkflowTask,
    editingFileId,
    editingPackage,
    expandedVersionFileId,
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
    filteredProducts,
    products,
    getProductBadges,
    ipsItems,
    isPackageSaved,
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
    maintenanceNotice,
    productForm,
    productCreateLoading,
    productCreateError,
    productFormOpen,
    productSearch,
    selectedIps,
    selectedPackage,
    selectedPackageId,
    selectedProduct,
    workflowStages,
    dataError,
    onAddFile,
    onBackToList,
    onCloseFileAssetSelector,
    onCloseFileMetadata,
    onConfirmFileAssetSelection,
    onDeleteFileAsset,
    onCloseFileUpload,
    onCloseProductForm,
    onCreateProduct,
    onFileAssetSearchChange,
    onFileUploadFieldChange,
    onFileFieldChange,
    onFormSceneChange,
    onFormWorkflowStageChange,
    onIpsChange,
    onLocalFileSelect,
    onMoveFile,
    onNewFileDraft,
    onOpenFileAssetSelector,
    onOpenFileUpload,
    onPackageSubmit,
    onProductFormFieldChange,
    onProductSearchChange,
    onProductSelect,
    onRemoveFile,
    onEditFile,
    onDownloadFile,
    onDownloadFileVersion,
    onPreviewFile,
    onPreviewFileVersion,
    canDownloadFile,
    canPreviewFile,
    onOpenProductForm,
    onSetActiveAdminTab,
    onSetFileAssetPage,
    onSetCurrentFileVersion,
    onSelectFileAsset,
    onToggleFileVersions,
    onUploadFileAsset,
    onIgnoreFileUploadConflict,
    onReplaceFileUploadConflict,
    onSelectFileUploadConflictTarget,
    onUpdateField,
    selectedFileAssetId,
  } = props

  return (
    <>
      <div className="maintenanceDetailHeader">
        <button type="button" onClick={onBackToList}>返回知识包列表</button>
        <div className="maintenanceDetailTitle">
          <p className="eyebrow">资料维护</p>
          <h2>正在维护：{editingPackage.name || selectedPackage?.name || '未命名知识包'}</h2>
        </div>
        <div className="detailMetaChips">
          <span>场景：{currentScene?.name ?? '未选择'}</span>
          <span>IPS：{selectedIps?.name ?? '未选择'}</span>
          <span>产品：{selectedProduct?.name ?? '未选择'}</span>
          <span>工作流阶段：{currentWorkflowStage?.name ?? '全部'}</span>
          <span>工作产出：{currentWorkflowTask?.name ?? '全部'}</span>
          <span>知识包 ID：{selectedPackageId ?? '保存后生成'}</span>
          <span className={`statusTag ${editingPackage.status}`}>{editingPackage.status}</span>
        </div>
      </div>

      {dataError && (
        <div className="errorNotice">
          <strong>资料数据加载异常</strong>
          <span>当前展示为空数据兜底，请检查本地数据或稍后重试。</span>
        </div>
      )}

      {maintenanceNotice && <div className="successNotice">{maintenanceNotice}</div>}

      <form className="documentForm maintenanceEditor" onSubmit={onPackageSubmit}>
        <div className="maintenanceActionBar">
          <div>
            <span className={`statusTag ${editingPackage.status}`}>{editingPackage.status}</span>
            <strong>{isPackageSaved ? '知识包详情' : '新增知识包'}</strong>
          </div>
          <div className="maintenanceActionButtons">
            <button type="submit">保存知识包</button>
            <button type="button" onClick={onBackToList}>取消</button>
            <button type="button" onClick={onBackToList}>返回列表</button>
          </div>
        </div>

        <div className="maintenanceTabs" role="tablist" aria-label="资料维护分区">
          <button
            type="button"
            className={activeAdminTab === 'basic' ? 'active' : ''}
            onClick={() => onSetActiveAdminTab('basic')}
          >
            基础信息
          </button>
          <button
            type="button"
            className={`${activeAdminTab === 'files' ? 'active' : ''} ${!isPackageSaved ? 'locked' : ''}`}
            onClick={() => onSetActiveAdminTab('files')}
          >
            包内文件 <span>{editingPackage.documents.length}</span>
          </button>
        </div>

        {activeAdminTab === 'basic' && (
          <section className="maintenanceTabPanel basicInfoPanel">
            <div className="sectionTitle compactTitle">
              <div>
                <p className="eyebrow">知识包基础信息</p>
                <h2>{isPackageSaved ? '编辑知识包信息' : '新增知识包信息'}</h2>
              </div>
              <span>{selectedPackageId ?? '新知识包'}</span>
            </div>

            <div className="formGrid">
              <label>
                知识包名称
                <input
                  value={editingPackage.name}
                  onChange={(event) => onUpdateField('name', event.target.value)}
                  placeholder="请输入知识包名称"
                  required
                />
              </label>

              <label>
                Code
                <input
                  value={editingPackage.code}
                  onChange={(event) => onUpdateField('code', event.target.value)}
                  placeholder="例如 manufacturing-demo-package"
                  pattern="[a-zA-Z0-9_-]+"
                  readOnly={isPackageSaved}
                  required
                />
              </label>
            </div>

            <div className="formGrid">
              <label>
                场景
                <select
                  value={editingPackage.sceneId}
                  onChange={(event) => onFormSceneChange(event.target.value)}
                  required
                >
                  {props.scenes.map((scene) => (
                    <option key={scene.id} value={scene.id}>{scene.name}</option>
                  ))}
                </select>
              </label>

              <label>
                IPS
                <select
                  value={editingPackage.ipsId}
                  onChange={(event) => onIpsChange(event.target.value)}
                >
                  {ipsItems.map((ips) => (
                    <option key={ips.id} value={ips.id}>{ips.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <ProductPicker
              ipsItems={ipsItems}
              selectedIps={selectedIps}
              selectedProduct={selectedProduct}
              filteredProducts={filteredProducts}
              products={products}
              productSearch={productSearch}
              productFormOpen={productFormOpen}
        productForm={productForm}
        productCreateLoading={productCreateLoading}
        productCreateError={productCreateError}
              editingPackage={editingPackage}
              getProductBadges={getProductBadges}
              onProductSearchChange={onProductSearchChange}
              onProductSelect={onProductSelect}
              onOpenProductForm={onOpenProductForm}
              onCloseProductForm={onCloseProductForm}
              onProductFormFieldChange={onProductFormFieldChange}
              onCreateProduct={onCreateProduct}
            />

            <div className="formGrid">
              <label>
                工作流阶段
                <select
                  value={editingPackage.workflowStageId}
                  onChange={(event) => onFormWorkflowStageChange(event.target.value)}
                  required
                >
                  <option value="">全部/未指定</option>
                  {workflowStages.map((workflowStage) => (
                    <option key={workflowStage.id} value={workflowStage.id}>{workflowStage.name}</option>
                  ))}
                </select>
              </label>

              <label>
                工作产出
                <select
                  value={editingPackage.workflowTaskId}
                  onChange={(event) => onUpdateField('workflowTaskId', event.target.value)}
                  disabled={!editingPackage.workflowStageId}
                  required
                >
                  <option value="">全部/未指定</option>
                  {availableWorkflowTasks.map((workflowTask) => (
                    <option key={workflowTask.id} value={workflowTask.id}>{workflowTask.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              标签
              <input
                value={editingPackage.tags}
                onChange={(event) => onUpdateField('tags', event.target.value)}
                placeholder="多个标签用逗号分隔"
              />
            </label>

            <label>
              描述
              <textarea
                value={editingPackage.description}
                onChange={(event) => onUpdateField('description', event.target.value)}
                placeholder="说明知识包用途、适用场景和维护说明"
              />
            </label>

            <div className="formGrid">
              <label>
                负责人
                <input
                  value={editingPackage.owner}
                  onChange={(event) => onUpdateField('owner', event.target.value)}
                  placeholder="知识包负责人"
                  required
                />
              </label>
              <label>
                状态
                <select
                  value={editingPackage.status}
                  onChange={(event) => onUpdateField('status', event.target.value)}
                >
                  <option value="active">active</option>
                  <option value="archived">archived</option>
                  <option value="backup">backup</option>
                </select>
              </label>
            </div>
          </section>
        )}

        {activeAdminTab === 'files' && (
          <PackageFileEditor
            isPackageSaved={isPackageSaved}
            editingPackage={editingPackage}
            expandedVersionFileId={expandedVersionFileId}
            selectedPackage={selectedPackage}
            selectedPackageId={selectedPackageId}
            editingFileId={editingFileId}
            fileDraft={fileDraft}
            fileSaveLoading={fileSaveLoading}
            fileSaveError={fileSaveError}
            fileAssetError={fileAssetError}
            fileAssetLoading={fileAssetLoading}
            fileAssetPage={fileAssetPage}
            fileAssetResult={fileAssetResult}
            fileAssetSearch={fileAssetSearch}
            fileAssetSelectorOpen={fileAssetSelectorOpen}
            fileAssetBindingError={fileAssetBindingError}
            fileAssetBindingLoading={fileAssetBindingLoading}
            fileAssetDeletingId={fileAssetDeletingId}
            pendingFileAssetToBind={pendingFileAssetToBind}
            fileUploadDraft={fileUploadDraft}
            fileUploadError={fileUploadError}
            fileUploadOpen={fileUploadOpen}
            fileUploadStage={fileUploadStage}
            fileUploadConflict={fileUploadConflict}
            fileUploadConflictTargetId={fileUploadConflictTargetId}
            fileVersionError={fileVersionError}
            fileVersionLoadingAssetId={fileVersionLoadingAssetId}
            fileVersionsByAsset={fileVersionsByAsset}
            previewPendingKey={previewPendingKey}
            onBackToBasic={() => onSetActiveAdminTab('basic')}
            onNewFileDraft={onNewFileDraft}
            onAddFile={onAddFile}
            onCloseFileUpload={onCloseFileUpload}
            onCloseFileAssetSelector={onCloseFileAssetSelector}
            onCloseFileMetadata={onCloseFileMetadata}
            onConfirmFileAssetSelection={onConfirmFileAssetSelection}
            onDeleteFileAsset={onDeleteFileAsset}
            onFileAssetSearchChange={onFileAssetSearchChange}
            onFileUploadFieldChange={onFileUploadFieldChange}
            onMoveFile={onMoveFile}
            onEditFile={onEditFile}
            onDownloadFile={onDownloadFile}
            onDownloadFileVersion={onDownloadFileVersion}
            onPreviewFile={onPreviewFile}
            onPreviewFileVersion={onPreviewFileVersion}
            canDownloadFile={canDownloadFile}
            canPreviewFile={canPreviewFile}
            onRemoveFile={onRemoveFile}
            onFileFieldChange={onFileFieldChange}
            onLocalFileSelect={onLocalFileSelect}
            onOpenFileAssetSelector={onOpenFileAssetSelector}
            onOpenFileUpload={onOpenFileUpload}
            onSetFileAssetPage={onSetFileAssetPage}
            onSetCurrentFileVersion={onSetCurrentFileVersion}
            onSelectFileAsset={onSelectFileAsset}
            onToggleFileVersions={onToggleFileVersions}
            onUploadFileAsset={onUploadFileAsset}
            onIgnoreFileUploadConflict={onIgnoreFileUploadConflict}
            onReplaceFileUploadConflict={onReplaceFileUploadConflict}
            onSelectFileUploadConflictTarget={onSelectFileUploadConflictTarget}
            selectedFileAssetId={selectedFileAssetId}
          />
        )}
      </form>
    </>
  )
}
