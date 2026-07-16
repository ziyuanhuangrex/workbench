import { hasRequiredPermissions } from './permission-matcher'
import { PermissionMatchMode } from './permission-match-mode.enum'

describe('hasRequiredPermissions', () => {
  it('passes ALL when all required permissions exist', () => {
    expect(
      hasRequiredPermissions({
        effectivePermissions: new Set(['user:read', 'user:update']),
        requiredPermissions: ['user:read', 'user:update'],
        mode: PermissionMatchMode.ALL,
      }),
    ).toBe(true)
  })

  it('rejects ALL when one permission is missing', () => {
    expect(
      hasRequiredPermissions({
        effectivePermissions: new Set(['user:read']),
        requiredPermissions: ['user:read', 'user:update'],
        mode: PermissionMatchMode.ALL,
      }),
    ).toBe(false)
  })

  it('passes ANY when one required permission exists', () => {
    expect(
      hasRequiredPermissions({
        effectivePermissions: new Set(['user:read']),
        requiredPermissions: ['user:update', 'user:read'],
        mode: PermissionMatchMode.ANY,
      }),
    ).toBe(true)
  })

  it('rejects ANY when no required permission exists', () => {
    expect(
      hasRequiredPermissions({
        effectivePermissions: new Set(['user:read']),
        requiredPermissions: ['role:update', 'role:read'],
        mode: PermissionMatchMode.ANY,
      }),
    ).toBe(false)
  })

  it('passes empty required permissions and deduplicates permissions', () => {
    expect(
      hasRequiredPermissions({
        effectivePermissions: new Set(['user:read', 'user:read']),
        requiredPermissions: [],
        mode: PermissionMatchMode.ALL,
      }),
    ).toBe(true)
    expect(
      hasRequiredPermissions({
        effectivePermissions: new Set(['user:read']),
        requiredPermissions: ['user:read', 'user:read'],
        mode: PermissionMatchMode.ALL,
      }),
    ).toBe(true)
  })
})
