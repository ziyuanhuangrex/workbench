export function formatAuditDetailValue(value) {
  if (value === undefined || value === null || value === '') return '—'
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 2)
    } catch {
      return '—'
    }
  }
  return String(value)
}

export function getAuditActorLabel(actorUser) {
  return formatAuditDetailValue(actorUser?.displayName || actorUser?.username || '已删除用户')
}

export function getAuditDetailFields(item) {
  return [
    ['操作类型', formatAuditDetailValue(item?.action)],
    ['操作对象类型', formatAuditDetailValue(item?.resourceType)],
    ['操作对象 ID', formatAuditDetailValue(item?.resourceId)],
    ['操作人', getAuditActorLabel(item?.actorUser)],
    ['操作时间', item?.createdAt ? new Date(item.createdAt).toLocaleString() : '—'],
    ['请求标识', formatAuditDetailValue(item?.requestId)],
    ['操作说明', formatAuditDetailValue(item?.summary)],
    ['变更信息', formatAuditDetailValue(item?.metadata)],
  ]
}
