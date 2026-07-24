export const PERMISSION_CODES = Object.freeze({
  OPERATION_AUDIT_READ: 'operation-audit:read',
})

export function hasPermission(currentUser, permissionCode) {
  if (!currentUser || typeof permissionCode !== 'string' || !permissionCode.trim()) return false
  if (!Array.isArray(currentUser.permissionCodes)) return false
  return currentUser.permissionCodes.includes(permissionCode)
}

export function resolveAuthorizedView(currentUser, requestedView, permissionCode) {
  return requestedView === 'audits' && !hasPermission(currentUser, permissionCode) ? 'packages' : requestedView
}
