import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { hasPermission, PERMISSION_CODES, resolveAuthorizedView } from '../auth/permissions.js'

function resolveMaintenanceView(currentUser, requestedView) {
  const canReadAudit = hasPermission(currentUser, PERMISSION_CODES.OPERATION_AUDIT_READ)
  return { canReadAudit, view: resolveAuthorizedView(currentUser, requestedView, PERMISSION_CODES.OPERATION_AUDIT_READ) }
}

test('operation audit visibility follows permission and updates across users', () => {
  const permitted = { id: 'custom-auditor', isSystem: false, permissionCodes: ['operation-audit:read'] }
  const systemWithoutPermission = { id: 'system-user', isSystem: true, permissionCodes: [] }

  assert.deepEqual(resolveMaintenanceView(permitted, 'audits'), { canReadAudit: true, view: 'audits' })
  assert.deepEqual(resolveMaintenanceView(systemWithoutPermission, 'audits'), { canReadAudit: false, view: 'packages' })
  assert.deepEqual(resolveMaintenanceView(null, 'audits'), { canReadAudit: false, view: 'packages' })
})

test('maintenance tabs retain shared fixed geometry', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8')
  const layoutStart = css.indexOf('.maintenanceViewTabs {')
  const layoutBlock = css.slice(layoutStart, css.indexOf('}', layoutStart) + 1)
  const buttonStart = css.indexOf('.maintenanceViewTabs button {')
  const buttonBlock = css.slice(buttonStart, css.indexOf('}', buttonStart) + 1)

  assert.notEqual(layoutStart, -1)
  assert.equal(layoutBlock.includes('align-items:center'), true)
  assert.equal(layoutBlock.includes('gap:10px'), true)
  assert.notEqual(buttonStart, -1)
  assert.equal(buttonBlock.includes('height:38px'), true)
  assert.equal(buttonBlock.includes('border-width:1px'), true)
  assert.equal(buttonBlock.includes('line-height:20px'), true)
})
