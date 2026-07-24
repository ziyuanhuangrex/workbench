export function getOperationAuditErrorMessage(error) {
  return error?.message || '操作日志加载失败'
}
