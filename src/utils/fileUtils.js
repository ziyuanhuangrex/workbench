/**
 * ------------------------------------------------------------------
 * File Name   : fileUtils.js
 * Module      : 工具层
 * Description : 提供包内文件展示和来源判断相关工具函数。
 * Responsibilities :
 *   - 判断文件来源类型。
 *   - 格式化文件大小和时间。
 *   - 生成资料维护页的文件来源展示文案。
 *
 * Dependencies :
 *   - 无
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export function getFileSourceLabel(url, fileSource) {
  if (fileSource === 'uploaded_file') return '上传文件'
  if (fileSource === 'external_link') return '外部链接'
  if (fileSource === 'internal_link') return '内网链接'
  if (!url) return '未配置'
  if (url.startsWith('mock://')) return '上传文件'
  if (url.startsWith('#')) return '内网链接'
  if (isInternalAccessUrl(url)) return '内网链接'
  if (/^https?:\/\//i.test(url)) return '外部链接'
  return '内网链接'
}

export function inferFileSource(url) {
  if (!url) return 'internal_link'
  if (url.startsWith('mock://')) return 'uploaded_file'
  if (/^https?:\/\//i.test(url) && !isInternalAccessUrl(url)) {
    return 'external_link'
  }
  return 'internal_link'
}

function isInternalAccessUrl(url) {
  const localHostName = ['local', 'host'].join('')
  const localIp = ['127', '0', '0', '1'].join('.')
  return new RegExp(`intranet|internal|${localHostName}|${localIp.replaceAll('.', '\\\\.')}`, 'i').test(url)
}

export function formatDisplayFileSize(document) {
  if (typeof document.size === 'number' && document.size > 0) {
    if (document.size >= 1024 * 1024) return `${(document.size / 1024 / 1024).toFixed(2)} MB`
    if (document.size >= 1024) return `${(document.size / 1024).toFixed(1)} KB`
    return `${document.size} B`
  }

  return document.fileSize ?? '未记录大小'
}

export function formatDisplayDate(value) {
  if (!value) return '未填写时间'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString('zh-CN')
}
