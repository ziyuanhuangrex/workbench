import assert from 'node:assert/strict'
import test from 'node:test'
import { formatAuditDetailValue, getAuditDetailFields } from './operationAuditDetailModel.js'

test('formats missing and structured audit detail values safely', () => {
  assert.equal(formatAuditDetailValue(null), '—')
  assert.equal(formatAuditDetailValue(undefined), '—')
  const formatted = formatAuditDetailValue({ code: 'KP-1', changes: ['name', 'status'] })
  assert.match(formatted, /\"code\": \"KP-1\"/)
  assert.match(formatted, /\n/)
  assert.equal(formatted.includes('[object Object]'), false)
})

test('builds all available basic detail fields and placeholders', () => {
  const fields = Object.fromEntries(getAuditDetailFields({
    action: 'knowledge-package:update', resourceType: 'knowledge-package', resourceId: 'package-1',
    actorUser: { displayName: '管理员' }, createdAt: '2026-07-23T01:00:00.000Z',
    requestId: 'request-1', summary: '更新知识包', metadata: null,
  }))
  assert.equal(fields['操作类型'], 'knowledge-package:update')
  assert.equal(fields['操作对象 ID'], 'package-1')
  assert.equal(fields['操作人'], '管理员')
  assert.equal(fields['请求标识'], 'request-1')
  assert.equal(fields['变更信息'], '—')
})
