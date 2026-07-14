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
