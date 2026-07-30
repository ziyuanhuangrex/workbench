/**
 * ------------------------------------------------------------------
 * File Name   : documentViewUtils.js
 * Module      : 工具层
 * Description : 处理知识包内文件的前端打开行为。
 * Responsibilities :
 *   - 校验文件访问链接是否存在。
 *   - 返回打开结果，由页面统一展示提示。
 *
 * Dependencies :
 *   - Browser window API
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export function handleOpenDocument(url) {
  if (!url) {
    return false
  }
  window.open(url, '_blank', 'noreferrer')
  return true
}

export function downloadBlobResponse(response, fallbackFilename = 'download') {
  if (!response?.blob) return false

  const objectUrl = URL.createObjectURL(response.blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = response.filename || fallbackFilename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0)

  return true
}

export function previewBlobResponse(response) {
  if (!response?.blob) return false

  const objectUrl = URL.createObjectURL(response.blob)
  const openedWindow = window.open(objectUrl, '_blank', 'noreferrer')
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)

  return Boolean(openedWindow)
}

export function isPreviewSupported(file = {}) {
  const mimeType = String(file.mimeType ?? '').toLowerCase()
  const extension = String(file.extension ?? file.format ?? '').toLowerCase()
  return (
    [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/gif',
      'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ].includes(mimeType) ||
    ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'txt', 'docx', 'xlsx', 'pptx'].includes(extension)
  )
}

export function getFilePreviewKey(file = {}, version = null) {
  return String(
    version?.id
      ?? version?.fileVersionId
      ?? file.currentVersion?.id
      ?? file.currentVersion?.fileVersionId
      ?? file.fileVersionId
      ?? file.fileAssetId
      ?? file.id
      ?? '',
  )
}
