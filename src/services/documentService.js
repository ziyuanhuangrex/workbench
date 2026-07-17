/**
 * ------------------------------------------------------------------
 * File Name   : documentService.js
 * Module      : Service Layer
 * Description : 保留页面兼容调用的文档服务门面。
 * Responsibilities :
 *   - 向页面暴露原有 documentService 方法名。
 *   - 将知识包、产品和文件操作转发到对应 Service。
 *   - 为默认文件资料补充展示字段，保持旧页面调用兼容。
 *
 * Dependencies :
 *   - knowledgePackageService
 *   - productService
 *   - fileService
 *   - data dictionaries
 *
 * Future :
 *   - 页面逐步迁移后可拆除旧命名方法，直接调用领域 Service。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { documentTypes } from '../data/documentTypes.js'
import { ipsList } from '../data/ips.js'
import { scenes } from '../data/scenes.js'
import { workflowStages } from '../data/workflowStages.js'
import { workflowTasks } from '../data/workflowTasks.js'
import { fileService } from './fileService.js'
import { knowledgePackageService } from './knowledgePackageService.js'
import { productService } from './productService.js'

function getDictionaries() {
  return {
    scenes,
    ipsList,
    products: productService.getProducts(),
    documentTypes,
    workflowStages,
    workflowTasks,
  }
}

function enrichDocument(document) {
  const products = productService.getProducts()
  const product = products.find((item) => item.id === document.productId)
  const scene = scenes.find((item) => item.id === document.sceneId)
  const documentType = documentTypes.find((item) => item.id === document.documentTypeId)
  const workflowStage = workflowStages.find(
    (item) => item.id === (document.workflowStageId ?? document.documentTypeId),
  )
  const workflowTask = workflowTasks.find((item) => item.id === document.workflowTaskId)
  const ips = ipsList.find((item) => item.id === product?.ipsId)

  return {
    ...document,
    product,
    scene,
    documentType,
    ips,
    productName: product?.name ?? '未知产品',
    productGroupName: product?.groupName ?? '未分组',
    sceneName: scene?.name ?? '未知场景',
    documentTypeName: documentType?.name ?? '未知类型',
    workflowStage,
    workflowTask,
    workflowStageId: document.workflowStageId ?? document.documentTypeId,
    workflowTaskId: document.workflowTaskId ?? '',
    workflowStageName: workflowStage?.name ?? documentType?.name ?? '未知阶段',
    workflowTaskName: workflowTask?.name ?? '全部',
    ipsName: ips?.name ?? '未知 IPS',
    fileSource: document.fileSource ?? 'internal_link',
    fileName: document.fileName ?? document.name,
    fileSize: document.fileSize ?? '未配置',
    fileFormat: document.fileFormat ?? 'link',
    permissionLevel: document.permissionLevel ?? 'department',
  }
}

export const documentService = {
  getScenes() {
    return scenes
  },

  getIps() {
    return ipsList
  },

  getProducts() {
    return productService.getProducts()
  },

  createProduct(payload) {
    return productService.createProduct(payload)
  },

  updateProduct(id, payload) {
    return productService.updateProduct(id, payload)
  },

  getProductTree() {
    return productService.getProductTree()
  },

  getDocumentTypes() {
    return documentTypes
  },

  getWorkflowStages() {
    return workflowStages
  },

  getWorkflowTasks() {
    return workflowTasks
  },

  getDocuments(filters = {}) {
    return fileService.getDocuments(filters, getDictionaries()).map(enrichDocument)
  },

  getKnowledgePackages(filters = {}) {
    return knowledgePackageService.getKnowledgePackages(filters)
  },

  uploadDocument(payload) {
    return knowledgePackageService.createKnowledgePackage(payload)
  },

  uploadFile(file) {
    return fileService.extractFileMetadata(file)
  },

  listFiles(files = []) {
    return fileService.listFiles(files)
  },

  getFileById(files = [], fileId) {
    return fileService.getFileById(files, fileId)
  },

  createFileAsset(payload) {
    return fileService.createFileAsset(payload)
  },

  updateFileAsset(file, updates) {
    return fileService.updateFileAsset(file, updates)
  },

  deleteFileAsset(fileAssetId) {
    return fileService.deleteFileAsset(fileAssetId)
  },

  listFileVersions(file) {
    return fileService.listFileVersions(file)
  },

  createFileVersion(file, updates) {
    return fileService.createFileVersion(file, updates)
  },

  deleteFileVersion(fileVersionId) {
    return fileService.deleteFileVersion(fileVersionId)
  },

  initializeUpload(payload) {
    return fileService.initializeUpload(payload)
  },

  confirmUpload(payload) {
    return fileService.confirmUpload(payload)
  },

  cancelUpload(payload) {
    return fileService.cancelUpload(payload)
  },

  getPreviewUrl(file) {
    return fileService.getPreviewUrl(file)
  },

  requestDownload(file) {
    return fileService.requestDownload(file)
  },

  updateDocument(id, payload) {
    return knowledgePackageService.updateKnowledgePackage(id, payload)
  },

  deleteDocument(id, payload) {
    return knowledgePackageService.deleteKnowledgePackage(id, payload)
  },

  addFilesToKnowledgePack(packId, files) {
    return knowledgePackageService.addFilesToKnowledgePackage(packId, files)
  },

  addFileToKnowledgePackage(packId, file) {
    return knowledgePackageService.addFileToKnowledgePackage(packId, file)
  },

  updateKnowledgeFile(packId, fileId, updates) {
    return knowledgePackageService.updateKnowledgeFile(packId, fileId, updates)
  },

  deleteKnowledgeFile(packId, fileId, payload) {
    return knowledgePackageService.removeFileFromKnowledgePackage(packId, fileId, payload)
  },

  removeFileFromKnowledgePackage(packId, fileId, payload) {
    return knowledgePackageService.removeFileFromKnowledgePackage(packId, fileId, payload)
  },

  reorderPackageFiles(packId, fileIds) {
    return knowledgePackageService.reorderPackageFiles(packId, fileIds)
  },

  resetKnowledgePacks() {
    return knowledgePackageService.resetKnowledgePackages()
  },

  subscribeKnowledgePacks(listener) {
    return knowledgePackageService.subscribeKnowledgePackages(listener)
  },
}
