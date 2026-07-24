import assert from 'node:assert/strict'
import test from 'node:test'
import { hasPermission, PERMISSION_CODES, resolveAuthorizedView } from './permissions.js'

test('hasPermission reads only a valid permissionCodes array', () => {
  assert.equal(hasPermission({ permissionCodes: [PERMISSION_CODES.OPERATION_AUDIT_READ] }, PERMISSION_CODES.OPERATION_AUDIT_READ), true)
  assert.equal(hasPermission({ permissionCodes: [] }, PERMISSION_CODES.OPERATION_AUDIT_READ), false)
  assert.equal(hasPermission({ isSystem: true, permissionCodes: [] }, PERMISSION_CODES.OPERATION_AUDIT_READ), false)
  assert.equal(hasPermission({ permissionCodes: 'operation-audit:read' }, PERMISSION_CODES.OPERATION_AUDIT_READ), false)
  assert.equal(hasPermission(null, PERMISSION_CODES.OPERATION_AUDIT_READ), false)
  assert.equal(hasPermission({ permissionCodes: [PERMISSION_CODES.OPERATION_AUDIT_READ] }, ''), false)
})

test('resolveAuthorizedView returns to packages when audit permission disappears', () => {
  const permitted = { permissionCodes: [PERMISSION_CODES.OPERATION_AUDIT_READ] }
  const denied = { isSystem: true, permissionCodes: [] }
  assert.equal(resolveAuthorizedView(permitted, 'audits', PERMISSION_CODES.OPERATION_AUDIT_READ), 'audits')
  assert.equal(resolveAuthorizedView(denied, 'audits', PERMISSION_CODES.OPERATION_AUDIT_READ), 'packages')
  assert.equal(resolveAuthorizedView(null, 'audits', PERMISSION_CODES.OPERATION_AUDIT_READ), 'packages')
})
