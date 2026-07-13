/**
 * ------------------------------------------------------------------
 * File Name   : documentViewUtils.js
 * Module      : 工具层
 * Description : 处理知识包内文件的前端打开行为。
 * Responsibilities :
 *   - 校验文件访问链接是否存在。
 *   - 对仅登记元数据的文件给出演示提示。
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
    window.alert('当前为前端演示版本，文件内容尚未上传至服务器')
    return
  }
  window.open(url, '_blank', 'noreferrer')
}
