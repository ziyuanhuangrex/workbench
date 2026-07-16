import { ALL_PERMISSION_CODES, PERMISSIONS } from './permission-catalog'
import { DEVELOPMENT_USER_SEEDS, ROLE_SEED_DEFINITIONS } from './role-permission-matrix'

describe('role permission matrix', () => {
  it('grants every permission explicitly to system-admin without wildcard permissions', () => {
    const systemAdmin = ROLE_SEED_DEFINITIONS.find((role) => role.code === 'system-admin')

    expect(systemAdmin).toBeDefined()
    expect(systemAdmin?.permissionCodes).toHaveLength(ALL_PERMISSION_CODES.length)
    expect(new Set(systemAdmin?.permissionCodes).size).toBe(ALL_PERMISSION_CODES.length)
    expect(systemAdmin?.permissionCodes).toEqual(expect.arrayContaining(ALL_PERMISSION_CODES))
    expect(systemAdmin?.permissionCodes).not.toContain('*')
    expect(systemAdmin?.permissionCodes).not.toContain('*:*')
  })

  it('keeps knowledge-admin away from system administration permissions', () => {
    const knowledgeAdmin = ROLE_SEED_DEFINITIONS.find((role) => role.code === 'knowledge-admin')

    expect(knowledgeAdmin).toBeDefined()
    expect(knowledgeAdmin?.permissionCodes).toContain(PERMISSIONS.KNOWLEDGE_PACKAGE.CREATE)
    expect(knowledgeAdmin?.permissionCodes).toContain(PERMISSIONS.FILE_ASSET.UPDATE)
    expect(knowledgeAdmin?.permissionCodes).toContain(PERMISSIONS.SEARCH.EXECUTE)
    expect(knowledgeAdmin?.permissionCodes).not.toContain(PERMISSIONS.USER.CREATE)
    expect(knowledgeAdmin?.permissionCodes).not.toContain(PERMISSIONS.ROLE.UPDATE)
    expect(knowledgeAdmin?.permissionCodes).not.toContain(PERMISSIONS.PERMISSION.DELETE)
    expect(knowledgeAdmin?.permissionCodes).not.toContain(PERMISSIONS.USER_ROLE.CREATE)
    expect(knowledgeAdmin?.permissionCodes).not.toContain(PERMISSIONS.ROLE_PERMISSION.CREATE)
  })

  it('keeps knowledge-user read-oriented and behavior-capable only', () => {
    const knowledgeUser = ROLE_SEED_DEFINITIONS.find((role) => role.code === 'knowledge-user')

    expect(knowledgeUser).toBeDefined()
    expect(knowledgeUser?.permissionCodes).toContain(PERMISSIONS.PRODUCT.READ)
    expect(knowledgeUser?.permissionCodes).toContain(PERMISSIONS.KNOWLEDGE_PACKAGE.READ)
    expect(knowledgeUser?.permissionCodes).toContain(PERMISSIONS.SEARCH.EXECUTE)
    expect(knowledgeUser?.permissionCodes).toContain(PERMISSIONS.FAVORITE.CREATE)
    expect(knowledgeUser?.permissionCodes).toContain(PERMISSIONS.RECENT_USAGE.DELETE)
    expect(knowledgeUser?.permissionCodes).not.toContain(PERMISSIONS.KNOWLEDGE_PACKAGE.CREATE)
    expect(knowledgeUser?.permissionCodes).not.toContain(PERMISSIONS.FILE_ASSET.UPDATE)
    expect(knowledgeUser?.permissionCodes).not.toContain(PERMISSIONS.USER.READ)
  })

  it('defines expected development users and role assignments', () => {
    expect(DEVELOPMENT_USER_SEEDS.map((user) => user.username)).toEqual([
      'dev-system-admin',
      'dev-knowledge-admin',
      'dev-knowledge-user',
      'dev-no-permission',
      'dev-disabled-user',
      'dev-locked-user',
    ])
    expect(DEVELOPMENT_USER_SEEDS.find((user) => user.username === 'dev-system-admin')?.roleCodes).toEqual([
      'system-admin',
    ])
    expect(DEVELOPMENT_USER_SEEDS.find((user) => user.username === 'dev-no-permission')?.roleCodes).toEqual([])
    expect(DEVELOPMENT_USER_SEEDS.find((user) => user.username === 'dev-disabled-user')?.status).toBe('DISABLED')
    expect(DEVELOPMENT_USER_SEEDS.find((user) => user.username === 'dev-locked-user')?.status).toBe('LOCKED')
  })

  it('uses valid User.userType values for development test users', () => {
    const allowedUserTypes = ['INTERNAL', 'EXTERNAL', 'SERVICE']

    expect(DEVELOPMENT_USER_SEEDS).toHaveLength(6)
    expect(DEVELOPMENT_USER_SEEDS.every((user) => allowedUserTypes.includes(user.userType))).toBe(true)
    expect(DEVELOPMENT_USER_SEEDS.every((user) => user.userType === 'INTERNAL')).toBe(true)
    expect(DEVELOPMENT_USER_SEEDS.map((user) => user.userType)).not.toContain('DEVELOPMENT')
    expect(DEVELOPMENT_USER_SEEDS.find((user) => user.username === 'dev-system-admin')?.status).toBe('ACTIVE')
    expect(DEVELOPMENT_USER_SEEDS.find((user) => user.username === 'dev-knowledge-admin')?.roleCodes).toEqual([
      'knowledge-admin',
    ])
    expect(DEVELOPMENT_USER_SEEDS.find((user) => user.username === 'dev-knowledge-user')?.roleCodes).toEqual([
      'knowledge-user',
    ])
  })
})
