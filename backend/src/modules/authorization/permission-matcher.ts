import { PermissionMatchMode } from './permission-match-mode.enum'

export function hasRequiredPermissions(params: {
  effectivePermissions: ReadonlySet<string>
  requiredPermissions: readonly string[]
  mode: PermissionMatchMode
}): boolean {
  const requiredPermissions = [...new Set(params.requiredPermissions)]

  if (requiredPermissions.length === 0) {
    return true
  }

  if (params.mode === PermissionMatchMode.ANY) {
    return requiredPermissions.some((permission) => params.effectivePermissions.has(permission))
  }

  return requiredPermissions.every((permission) => params.effectivePermissions.has(permission))
}
