/**
 * ------------------------------------------------------------------
 * File Name   : localFileRepository.js
 * Module      : Repository Layer
 * Description : 提供本地文件元数据提取能力，不持久化文件内容。
 * Responsibilities :
 *   - 从浏览器 File 对象读取名称、格式、大小和修改时间。
 *   - 标记 storageStatus 为 metadata-only。
 *   - 避免写入 File 对象或 blob URL。
 *
 * Dependencies :
 *   - fileMapper
 *
 * Future :
 *   - 未来可替换为真实文件上传 Repository。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { createId, normalizeFile } from '../../mappers/fileMapper.js'
import { REPOSITORY_ERROR_CODES, repositoryFailure, repositorySuccess } from '../../errors/repositoryError.js'

function formatFileSize(size) {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${size} B`
}

function slugify(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const localFileRepository = {
  listFiles(files = []) {
    return Array.isArray(files) ? files.map((file) => normalizeFile(file)) : []
  },

  getFileById(files = [], fileId) {
    return this.listFiles(files).find((file) => file.id === fileId || file.fileAssetId === fileId) ?? null
  },

  createFileAsset(payload = {}) {
    return repositorySuccess(normalizeFile({
      ...payload,
      fileAssetId: payload.fileAssetId ?? createId('file-asset'),
      fileVersionId: payload.fileVersionId ?? createId('file-version'),
      versionNo: payload.versionNo ?? 1,
      uploadStatus: payload.uploadStatus ?? 'pending',
      previewStatus: payload.previewStatus ?? 'unavailable',
      storageProvider: payload.storageProvider ?? 'metadata-only',
    }))
  },

  updateFileAsset(file, updates = {}) {
    return repositorySuccess(normalizeFile({ ...file, ...updates, updatedAt: new Date().toISOString().slice(0, 10) }))
  },

  deleteFileAsset(fileAssetId) {
    return repositorySuccess({ fileAssetId })
  },

  listFileVersions(file = {}) {
    return Array.isArray(file.versions) ? file.versions : [normalizeFile(file)]
  },

  createFileVersion(file = {}, updates = {}) {
    const current = normalizeFile(file)
    const nextVersionNo = (Number(current.versionNo) || 1) + 1
    const nextFileVersionId = createId('file-version')
    const nextFile = normalizeFile({
      ...current,
      ...updates,
      fileAssetId: current.fileAssetId,
      fileVersionId: nextFileVersionId,
      versionNo: nextVersionNo,
      updatedAt: new Date().toISOString().slice(0, 10),
      versions: [
        ...(current.versions ?? []),
        {
          fileVersionId: nextFileVersionId,
          versionNo: nextVersionNo,
          fileName: updates.fileName ?? updates.name ?? current.fileName,
          originalFilename: updates.originalFilename ?? current.originalFilename,
          fileSize: updates.fileSize ?? updates.size ?? current.fileSize,
          fileHash: updates.fileHash ?? '',
          mimeType: updates.mimeType ?? current.mimeType,
          extension: updates.extension ?? current.extension,
          uploadStatus: updates.uploadStatus ?? 'pending',
          previewStatus: updates.previewStatus ?? 'unavailable',
          virusScanStatus: updates.virusScanStatus ?? 'skipped',
          storageProvider: updates.storageProvider ?? 'metadata-only',
          objectKey: updates.objectKey ?? '',
          previewUrl: updates.previewUrl ?? '',
          downloadUrl: updates.downloadUrl ?? updates.url ?? '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString().slice(0, 10),
          uploadedBy: updates.uploadedBy ?? updates.owner ?? current.uploadedBy,
        },
      ],
    })
    return repositorySuccess(nextFile)
  },

  deleteFileVersion(fileVersionId) {
    return repositorySuccess({ fileVersionId })
  },

  initializeUpload(payload = {}) {
    void payload
    return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'localStorage 模式不支持真实文件上传，请切换 API 模式。')
  },

  initiateFileUpload(payload = {}) {
    return this.initializeUpload(payload)
  },

  uploadFileContent(sessionId, file) {
    void sessionId
    void file
    return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'localStorage 模式不支持真实文件上传，请切换 API 模式。')
  },

  completeFileUpload(sessionId) {
    void sessionId
    return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'localStorage 模式不支持真实文件上传，请切换 API 模式。')
  },

  confirmUpload(payload = {}) {
    void payload
    return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'localStorage 模式不支持真实文件上传，请切换 API 模式。')
  },

  cancelUpload(payload = {}) {
    return repositorySuccess({
      ...payload,
      uploadStatus: 'cancelled',
    })
  },

  getPreviewUrl(file = {}) {
    return repositorySuccess({
      previewStatus: file.previewUrl ? 'ready' : 'unavailable',
      previewUrl: file.previewUrl ?? '',
    })
  },

  requestDownload(file = {}) {
    return repositorySuccess({
      downloadPermission: file.downloadPermission ?? file.permissionLevel ?? 'department',
      downloadUrl: file.downloadUrl ?? file.url ?? '',
      storageStatus: file.storageStatus ?? 'metadata-only',
    })
  },

  previewFileAsset(file = {}) {
    return this.getPreviewUrl(file)
  },

  downloadFileAsset(file = {}) {
    return this.requestDownload(file)
  },

  addFileToKnowledgePackage(packageId, file) {
    return repositorySuccess(normalizeFile(file, packageId))
  },

  removeFileFromKnowledgePackage(packageId, fileId) {
    return repositorySuccess({ packageId, fileId })
  },

  reorderPackageFiles(packageId, fileIds = []) {
    return repositorySuccess({ packageId, fileIds })
  },

  extractMetadata(file) {
    const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : ''
    const lastModifiedDate = file.lastModified
      ? new Date(file.lastModified).toISOString()
      : new Date().toISOString()

    return {
      success: true,
      data: {
        id: `local-file-${Date.now()}-${slugify(file.name) || createId('file')}`,
        fileAssetId: createId('file-asset'),
        fileVersionId: createId('file-version'),
        name: file.name,
        fileName: file.name,
        originalFilename: file.name,
        displayName: file.name,
        size: file.size,
        fileSize: file.size,
        fileHash: '',
        mimeType: file.type ?? '',
        extension,
        fileSizeLabel: formatFileSize(file.size),
        format: extension || 'file',
        fileFormat: extension,
        materialTypeId: '',
        versionNo: 1,
        uploadStatus: 'pending',
        previewStatus: 'unavailable',
        virusScanStatus: 'skipped',
        downloadPermission: 'department',
        lastModified: lastModifiedDate,
        createdAt: lastModifiedDate,
        updatedAt: lastModifiedDate.slice(0, 10),
        uploadedBy: '',
        description: '',
        fileSource: 'uploaded_file',
        url: '',
        storageProvider: 'metadata-only',
        objectKey: '',
        previewUrl: '',
        downloadUrl: '',
        storageStatus: 'metadata-only',
        status: 'active',
      },
    }
  },
}
