/**
 * ------------------------------------------------------------------
 * File Name   : MaintenancePage.jsx
 * Module      : UI 页面
 * Description : 组合资料维护页的列表态和知识包详情态。
 * Responsibilities :
 *   - 渲染资料维护页面入口、列表和编辑器。
 *   - 使用 useMaintenanceController 获取维护动作和状态。
 *   - 将知识包维护数据传递给拆分后的 UI 组件。
 *
 * Dependencies :
 *   - useMaintenanceController
 *   - MaintenanceHero
 *   - MaintenanceList
 *   - MaintenanceEditor
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import MaintenanceEditor from '../components/maintenance/MaintenanceEditor.jsx'
import MaintenanceHero from '../components/maintenance/MaintenanceHero.jsx'
import MaintenanceList from '../components/maintenance/MaintenanceList.jsx'
import OperationAuditPanel from '../components/maintenance/OperationAuditPanel.jsx'
import { useAuth } from '../auth/useAuth.js'
import { hasPermission, PERMISSION_CODES, resolveAuthorizedView } from '../auth/permissions.js'
import { useEffect, useState } from 'react'
import { useMaintenanceController } from '../hooks/useMaintenanceController.js'
import { createEmptyPackageFileForm, createEmptyProductForm } from '../utils/maintenanceFormUtils.js'

export default function MaintenancePage(props) {
  const { currentUser } = useAuth()
  const [listView, setListView] = useState('packages')
  const canReadOperationAudit = hasPermission(currentUser, PERMISSION_CODES.OPERATION_AUDIT_READ)

  useEffect(() => {
    const authorizedView = resolveAuthorizedView(currentUser, listView, PERMISSION_CODES.OPERATION_AUDIT_READ)
    if (authorizedView !== listView) setListView(authorizedView)
  }, [currentUser, listView])
  const controller = useMaintenanceController(props)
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
    filteredPackages,
    filteredProducts,
    getProductBadges,
    handleAddFile,
    handleCloseFileAssetSelector,
    handleCloseFileMetadata,
    handleConfirmFileAssetSelection,
    handleDeleteFileAsset,
    handleCreatePackageDraft,
    handleCreateProduct,
    handleDeletePackage,
    handleEditFile,
    handleDownloadFile,
    handleDownloadFileVersion,
    handleFormSceneChange,
    handleFormWorkflowStageChange,
    handleFileAssetSearchChange,
    handleFileUploadFieldChange,
    handleIpsChange,
    handleLocalFileSelect,
    handleMoveFile,
    handlePreviewFile,
    handlePreviewFileVersion,
    handleOpenFileAssetSelector,
    handleOpenFileUpload,
    handleOpenPackage,
    handlePackageSubmit,
    handleProductSelect,
    handleRemoveFile,
    handleResetDemoData,
    demoResetLoading,
    handleReturnToPackageList,
    handleSetCurrentFileVersion,
    handleToggleFileVersions,
    handleCloseFileUpload,
    handleUploadFileAsset,
    handleIgnoreFileUploadConflict,
    handleReplaceFileUploadConflict,
    setFileUploadConflictTargetId,
    isPackageSaved,
    maintenanceMode,
    maintenanceNotice,
    packageSearch,
    productForm,
    productFormOpen,
    productSearch,
    selectedIps,
    selectedFileAssetId,
    selectedPackage,
    selectedPackageId,
    selectedProduct,
    canDownloadFile,
    canPreviewFile,
    setActiveAdminTab,
    setEditingFileId,
    setFileDraft,
    setFileAssetPage,
    setSelectedFileAssetId,
    setPackageSearch,
    setProductForm,
    setProductFormOpen,
    setProductSearch,
    updateField,
    updateFileField,
    updateProductFormField,
  } = controller

  if (maintenanceMode === 'list') {
    return (
      <section className="mainPanel maintenancePage">
        <MaintenanceHero onCreate={handleCreatePackageDraft} onReset={handleResetDemoData} resetLoading={demoResetLoading} />
        {canReadOperationAudit && (
          <div className="maintenanceTabs maintenanceViewTabs" role="tablist" aria-label="资料维护视图">
            <button type="button" role="tab" aria-selected={listView === 'packages'} className={listView === 'packages' ? 'active' : ''} onClick={() => setListView('packages')}>知识包</button>
            <button type="button" role="tab" aria-selected={listView === 'audits'} className={listView === 'audits' ? 'active' : ''} onClick={() => setListView('audits')}>操作日志</button>
          </div>
        )}
        {props.dataError && (
          <div className="errorNotice">
            <strong>资料数据加载异常</strong>
            <span>当前展示为空数据兜底，请检查本地数据或稍后重试。</span>
          </div>
        )}
        {maintenanceNotice && <div className="successNotice">{maintenanceNotice}</div>}
        {listView === 'audits' && canReadOperationAudit ? <OperationAuditPanel canReadDetail={canReadOperationAudit} sessionIdentity={currentUser?.id ?? ''} /> : <MaintenanceList
          packages={props.packages}
          filteredPackages={filteredPackages}
          packageSearch={packageSearch}
          onPackageSearchChange={setPackageSearch}
          onCreate={handleCreatePackageDraft}
          onOpenPackage={handleOpenPackage}
          onDeletePackage={handleDeletePackage}
        />}
      </section>
    )
  }

  return (
    <section className="mainPanel maintenancePage">
      <MaintenanceEditor
        activeAdminTab={activeAdminTab}
        availableWorkflowTasks={availableWorkflowTasks}
        currentScene={currentScene}
        currentWorkflowStage={currentWorkflowStage}
        currentWorkflowTask={currentWorkflowTask}
        dataError={props.dataError}
        editingFileId={editingFileId}
        editingPackage={editingPackage}
        expandedVersionFileId={expandedVersionFileId}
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
        filteredProducts={filteredProducts}
        getProductBadges={getProductBadges}
        ipsItems={props.ipsItems}
        isPackageSaved={isPackageSaved}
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
        maintenanceNotice={maintenanceNotice}
        productForm={productForm}
        productFormOpen={productFormOpen}
        productSearch={productSearch}
        scenes={props.scenes}
        selectedIps={selectedIps}
        selectedPackage={selectedPackage}
        selectedPackageId={selectedPackageId}
        selectedProduct={selectedProduct}
        workflowStages={props.workflowStages}
        onAddFile={handleAddFile}
        onBackToList={handleReturnToPackageList}
        onCloseFileAssetSelector={handleCloseFileAssetSelector}
        onCloseFileMetadata={handleCloseFileMetadata}
        onConfirmFileAssetSelection={handleConfirmFileAssetSelection}
        onDeleteFileAsset={handleDeleteFileAsset}
        onCloseFileUpload={handleCloseFileUpload}
        onCloseProductForm={() => setProductFormOpen(false)}
        onCreateProduct={handleCreateProduct}
        onFileAssetSearchChange={handleFileAssetSearchChange}
        onFileUploadFieldChange={handleFileUploadFieldChange}
        onEditFile={handleEditFile}
        onDownloadFile={handleDownloadFile}
        onDownloadFileVersion={handleDownloadFileVersion}
        onPreviewFile={handlePreviewFile}
        onPreviewFileVersion={handlePreviewFileVersion}
        canDownloadFile={canDownloadFile}
        canPreviewFile={canPreviewFile}
        onFileFieldChange={updateFileField}
        onFormSceneChange={handleFormSceneChange}
        onFormWorkflowStageChange={handleFormWorkflowStageChange}
        onIpsChange={handleIpsChange}
        onLocalFileSelect={handleLocalFileSelect}
        onMoveFile={handleMoveFile}
        onNewFileDraft={() => {
          setEditingFileId(null)
          setFileDraft(createEmptyPackageFileForm())
        }}
        onOpenFileAssetSelector={handleOpenFileAssetSelector}
        onOpenFileUpload={handleOpenFileUpload}
        onPackageSubmit={handlePackageSubmit}
        onProductFormFieldChange={updateProductFormField}
        onProductSearchChange={setProductSearch}
        onProductSelect={handleProductSelect}
        onRemoveFile={handleRemoveFile}
        onOpenProductForm={() => {
          setProductForm(createEmptyProductForm(editingPackage.ipsId, productSearch))
          setProductFormOpen(true)
        }}
        onSetActiveAdminTab={setActiveAdminTab}
        onSetCurrentFileVersion={handleSetCurrentFileVersion}
        onSetFileAssetPage={setFileAssetPage}
        onToggleFileVersions={handleToggleFileVersions}
        onUploadFileAsset={handleUploadFileAsset}
        onIgnoreFileUploadConflict={handleIgnoreFileUploadConflict}
        onReplaceFileUploadConflict={handleReplaceFileUploadConflict}
        onSelectFileUploadConflictTarget={setFileUploadConflictTargetId}
        onSelectFileAsset={setSelectedFileAssetId}
        onUpdateField={updateField}
        selectedFileAssetId={selectedFileAssetId}
      />
    </section>
  )
}
