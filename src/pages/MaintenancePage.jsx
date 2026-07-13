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
import { useMaintenanceController } from '../hooks/useMaintenanceController.js'
import { createEmptyPackageFileForm, createEmptyProductForm } from '../utils/maintenanceFormUtils.js'

export default function MaintenancePage(props) {
  const controller = useMaintenanceController(props)
  const {
    activeAdminTab,
    availableWorkflowTasks,
    currentScene,
    currentWorkflowStage,
    currentWorkflowTask,
    editingFileId,
    editingPackage,
    fileDraft,
    filteredPackages,
    filteredProducts,
    getProductBadges,
    handleAddFile,
    handleCreatePackageDraft,
    handleCreateProduct,
    handleDeletePackage,
    handleEditFile,
    handleFormSceneChange,
    handleFormWorkflowStageChange,
    handleIpsChange,
    handleLocalFileSelect,
    handleMoveFile,
    handleOpenPackage,
    handlePackageSubmit,
    handleProductSelect,
    handleRemoveFile,
    handleResetDemoData,
    handleReturnToPackageList,
    isPackageSaved,
    maintenanceMode,
    maintenanceNotice,
    packageSearch,
    productForm,
    productFormOpen,
    productSearch,
    selectedIps,
    selectedPackage,
    selectedPackageId,
    selectedProduct,
    setActiveAdminTab,
    setEditingFileId,
    setFileDraft,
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
        <MaintenanceHero onCreate={handleCreatePackageDraft} onReset={handleResetDemoData} />
        {props.dataError && (
          <div className="errorNotice">
            <strong>资料数据加载异常</strong>
            <span>当前展示为空数据兜底，请检查本地数据或稍后重试。</span>
          </div>
        )}
        {maintenanceNotice && <div className="successNotice">{maintenanceNotice}</div>}
        <MaintenanceList
          packages={props.packages}
          filteredPackages={filteredPackages}
          packageSearch={packageSearch}
          onPackageSearchChange={setPackageSearch}
          onCreate={handleCreatePackageDraft}
          onOpenPackage={handleOpenPackage}
          onDeletePackage={handleDeletePackage}
        />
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
        fileDraft={fileDraft}
        filteredProducts={filteredProducts}
        getProductBadges={getProductBadges}
        ipsItems={props.ipsItems}
        isPackageSaved={isPackageSaved}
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
        onCloseProductForm={() => setProductFormOpen(false)}
        onCreateProduct={handleCreateProduct}
        onEditFile={handleEditFile}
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
        onUpdateField={updateField}
      />
    </section>
  )
}
