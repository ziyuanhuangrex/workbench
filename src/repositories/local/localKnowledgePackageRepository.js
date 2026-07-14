/**
 * ------------------------------------------------------------------
 * File Name   : localKnowledgePackageRepository.js
 * Module      : Repository Layer
 * Description : 基于 localStorage 实现知识包仓储。
 * Responsibilities :
 *   - 读取、创建、更新、删除知识包和包内文件元数据。
 *   - 首次访问时安全初始化默认演示数据，不重复覆盖用户数据。
 *   - 保留同标签页和多标签页数据同步能力。
 *
 * Dependencies :
 *   - localStorageClient
 *   - storageKeys
 *   - knowledgePackageMapper
 *   - repositoryEvents
 *   - appConfig
 *
 * Future :
 *   - 未来可被 API Repository 替换，不影响 Service 与页面调用。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { appConfig } from '../../config/appConfig.js'
import { knowledgePackages as seedKnowledgePackages } from '../../data/knowledgePackages.js'
import { REPOSITORY_ERROR_CODES, repositoryFailure, repositorySuccess } from '../../errors/repositoryError.js'
import { normalizeFile } from '../../mappers/fileMapper.js'
import { normalizeKnowledgePackage, normalizeKnowledgePackages } from '../../mappers/knowledgePackageMapper.js'
import { notifyKnowledgePackagesUpdated, subscribeKnowledgePackagesUpdated } from '../repositoryEvents.js'
import { localStorageClient } from '../../storage/localStorageClient.js'
import { STORAGE_KEYS } from '../../storage/storageKeys.js'

function getSeedPackages() {
  return appConfig.enableDemoData ? seedKnowledgePackages : []
}

function readPackages() {
  if (!localStorageClient.has(STORAGE_KEYS.KNOWLEDGE_PACKAGES)) {
    const seeded = normalizeKnowledgePackages(getSeedPackages())
    localStorageClient.setJson(STORAGE_KEYS.KNOWLEDGE_PACKAGES, seeded)
    return seeded
  }

  return normalizeKnowledgePackages(
    localStorageClient.getJson(STORAGE_KEYS.KNOWLEDGE_PACKAGES, normalizeKnowledgePackages(getSeedPackages())),
  )
}

function writePackages(packages, notify = true) {
  const normalized = normalizeKnowledgePackages(packages)
  const success = localStorageClient.setJson(STORAGE_KEYS.KNOWLEDGE_PACKAGES, normalized)
  if (success && notify) notifyKnowledgePackagesUpdated()
  return success
}

function updatePackages(updater) {
  const packages = readPackages()
  const nextPackages = normalizeKnowledgePackages(updater(packages))
  return writePackages(nextPackages) ? nextPackages : null
}

function createVersionSnapshot(file) {
  return {
    fileVersionId: file.fileVersionId,
    versionNo: file.versionNo,
    fileName: file.fileName,
    originalFilename: file.originalFilename,
    displayName: file.displayName,
    fileSize: file.fileSize,
    fileHash: file.fileHash,
    mimeType: file.mimeType,
    extension: file.extension,
    uploadStatus: file.uploadStatus,
    previewStatus: file.previewStatus,
    virusScanStatus: file.virusScanStatus,
    downloadPermission: file.downloadPermission,
    storageProvider: file.storageProvider,
    objectKey: file.objectKey,
    previewUrl: file.previewUrl,
    downloadUrl: file.downloadUrl,
    createdAt: file.createdAt,
    updatedAt: file.updatedAt,
    uploadedBy: file.uploadedBy,
  }
}

export const localKnowledgePackageRepository = {
  getAll() {
    return readPackages()
  },

  getById(id) {
    return readPackages().find((pack) => pack.id === id) ?? null
  },

  create(payload) {
    const packages = readPackages()
    const normalized = normalizeKnowledgePackage(payload)
    return writePackages([normalized, ...packages])
      ? repositorySuccess(normalized)
      : repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '知识包写入失败')
  },

  update(id, updates) {
    let updatedPackage = null
    const nextPackages = updatePackages((packages) => packages.map((pack) => {
      if (pack.id !== id) return pack
      updatedPackage = normalizeKnowledgePackage({
        ...pack,
        ...updates,
        id,
        createdAt: pack.createdAt,
        updatedAt: new Date().toISOString(),
      })
      return updatedPackage
    }))

    if (!nextPackages) return repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '知识包写入失败')
    return updatedPackage
      ? repositorySuccess(updatedPackage)
      : repositoryFailure(REPOSITORY_ERROR_CODES.PACKAGE_NOT_FOUND, '未找到知识包')
  },

  delete(id) {
    const packages = readPackages()
    if (!packages.some((pack) => pack.id === id)) {
      return repositoryFailure(REPOSITORY_ERROR_CODES.PACKAGE_NOT_FOUND, '未找到知识包', { id })
    }

    return writePackages(packages.filter((pack) => pack.id !== id))
      ? repositorySuccess({ id })
      : repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '知识包删除失败', { id })
  },

  addFiles(packageId, files) {
    const normalizedFiles = Array.isArray(files) ? files.map((file) => normalizeFile(file, packageId)) : []
    let updatedPackage = null
    const nextPackages = updatePackages((packages) => packages.map((pack) => {
      if (pack.id !== packageId) return pack
      updatedPackage = normalizeKnowledgePackage({
        ...pack,
        documents: [...(pack.documents ?? []), ...normalizedFiles],
        updatedAt: new Date().toISOString(),
      })
      return updatedPackage
    }))

    if (!nextPackages) return repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '文件写入失败')
    return updatedPackage
      ? repositorySuccess(updatedPackage)
      : repositoryFailure(REPOSITORY_ERROR_CODES.PACKAGE_NOT_FOUND, '未找到知识包')
  },

  addFileToKnowledgePackage(packageId, file) {
    return this.addFiles(packageId, [file])
  },

  updateFile(packageId, fileId, updates) {
    let updatedPackage = null
    let fileExists = false
    const nextPackages = updatePackages((packages) => packages.map((pack) => {
      if (pack.id !== packageId) return pack
      updatedPackage = normalizeKnowledgePackage({
        ...pack,
        documents: (pack.documents ?? []).map((file) => {
          if (file.id !== fileId) return file
          fileExists = true
          const normalizedFile = normalizeFile(file, packageId)
          const normalizedNextFile = normalizeFile({
            ...normalizedFile,
            ...updates,
            id: fileId,
            updatedAt: new Date().toISOString().slice(0, 10),
          }, packageId)
          const shouldAppendVersion = normalizedNextFile.fileVersionId !== normalizedFile.fileVersionId
            || normalizedNextFile.versionNo !== normalizedFile.versionNo
          return shouldAppendVersion
            ? {
                ...normalizedNextFile,
                versions: [
                  ...(normalizedFile.versions ?? [createVersionSnapshot(normalizedFile)]),
                  createVersionSnapshot(normalizedNextFile),
                ],
              }
            : normalizedNextFile
        }),
        updatedAt: new Date().toISOString(),
      })
      return updatedPackage
    }))

    if (!nextPackages) return repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '文件写入失败')
    if (!updatedPackage) return repositoryFailure(REPOSITORY_ERROR_CODES.PACKAGE_NOT_FOUND, '未找到知识包')
    return fileExists
      ? repositorySuccess(updatedPackage)
      : repositoryFailure(REPOSITORY_ERROR_CODES.FILE_NOT_FOUND, '未找到文件')
  },

  deleteFile(packageId, fileId) {
    return this.removeFileFromKnowledgePackage(packageId, fileId)
  },

  removeFileFromKnowledgePackage(packageId, fileId) {
    let updatedPackage = null
    const nextPackages = updatePackages((packages) => packages.map((pack) => {
      if (pack.id !== packageId) return pack
      updatedPackage = normalizeKnowledgePackage({
        ...pack,
        documents: (pack.documents ?? []).filter((file) => file.id !== fileId),
        updatedAt: new Date().toISOString(),
      })
      return updatedPackage
    }))

    if (!nextPackages) return repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '文件删除失败')
    return updatedPackage
      ? repositorySuccess(updatedPackage)
      : repositoryFailure(REPOSITORY_ERROR_CODES.PACKAGE_NOT_FOUND, '未找到知识包')
  },

  reorderPackageFiles(packageId, fileIds = []) {
    let updatedPackage = null
    const nextPackages = updatePackages((packages) => packages.map((pack) => {
      if (pack.id !== packageId) return pack
      const currentFiles = pack.documents ?? []
      const fileById = new Map(currentFiles.map((file) => [file.id, file]))
      const orderedFiles = fileIds.map((id) => fileById.get(id)).filter(Boolean)
      const restFiles = currentFiles.filter((file) => !fileIds.includes(file.id))
      updatedPackage = normalizeKnowledgePackage({
        ...pack,
        documents: [...orderedFiles, ...restFiles],
        updatedAt: new Date().toISOString(),
      })
      return updatedPackage
    }))

    if (!nextPackages) return repositoryFailure(REPOSITORY_ERROR_CODES.STORAGE_WRITE_FAILED, '文件排序失败')
    return updatedPackage
      ? repositorySuccess(updatedPackage)
      : repositoryFailure(REPOSITORY_ERROR_CODES.PACKAGE_NOT_FOUND, '未找到知识包')
  },

  reset() {
    const seeded = normalizeKnowledgePackages(getSeedPackages())
    writePackages(seeded)
    return seeded
  },

  subscribe(listener) {
    if (typeof window === 'undefined') return () => {}

    const handleUpdate = () => listener(readPackages())
    const unsubscribeLocal = subscribeKnowledgePackagesUpdated(handleUpdate)
    const handleStorage = (event) => {
      if (event.key === STORAGE_KEYS.KNOWLEDGE_PACKAGES) handleUpdate()
    }

    window.addEventListener('storage', handleStorage)
    return () => {
      unsubscribeLocal()
      window.removeEventListener('storage', handleStorage)
    }
  },
}
