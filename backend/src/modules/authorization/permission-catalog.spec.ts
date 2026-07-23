import { ALL_PERMISSION_CODES, PERMISSION_DEFINITIONS } from './permission-catalog'
import { ROLE_SEED_DEFINITIONS } from './role-permission-matrix'

const PERMISSION_CODE_PATTERN = /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

describe('permission catalog', () => {
  it('defines stable non-empty unique permission codes', () => {
    expect(PERMISSION_DEFINITIONS).toHaveLength(64)
    expect(new Set(ALL_PERMISSION_CODES).size).toBe(ALL_PERMISSION_CODES.length)

    for (const definition of PERMISSION_DEFINITIONS) {
      expect(definition.code).toMatch(PERMISSION_CODE_PATTERN)
      expect(definition.code).not.toBe('*')
      expect(definition.code).not.toBe('*:*')
      expect(UUID_PATTERN.test(definition.code)).toBe(false)
      expect(definition.name.trim()).not.toBe('')
      expect(definition.description.trim()).not.toBe('')
      expect(definition.module.trim()).not.toBe('')
      expect(definition.action.trim()).not.toBe('')
    }
  })

  it('only references catalog permissions from role matrices', () => {
    const catalogCodes = new Set(ALL_PERMISSION_CODES)

    for (const role of ROLE_SEED_DEFINITIONS) {
      expect(role.permissionCodes.length).toBeGreaterThan(0)
      expect(new Set(role.permissionCodes).size).toBe(role.permissionCodes.length)

      for (const permissionCode of role.permissionCodes) {
        expect(catalogCodes.has(permissionCode)).toBe(true)
      }
    }
  })
})
