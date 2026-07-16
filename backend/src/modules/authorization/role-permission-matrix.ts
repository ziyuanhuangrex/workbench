import { ALL_PERMISSION_CODES, PERMISSIONS } from './permission-catalog'

export interface RoleSeedDefinition {
  code: string
  name: string
  description: string
  roleType: string
  isSystem: boolean
  sortOrder: number
  permissionCodes: readonly string[]
}

const DEVELOPMENT_USER_TYPE = 'INTERNAL'

const businessConfigurationPermissions = [
  ...Object.values(PERMISSIONS.BUSINESS_SCENE),
  ...Object.values(PERMISSIONS.BUSINESS_STAGE),
  ...Object.values(PERMISSIONS.PRODUCT),
  ...Object.values(PERMISSIONS.MATERIAL_TYPE),
] as const

const knowledgeAssetPermissions = [
  ...Object.values(PERMISSIONS.KNOWLEDGE_PACKAGE),
  ...Object.values(PERMISSIONS.FILE_ASSET),
  ...Object.values(PERMISSIONS.FILE_VERSION),
  ...Object.values(PERMISSIONS.PACKAGE_FILE),
] as const

const behaviorPermissions = [
  ...Object.values(PERMISSIONS.FAVORITE),
  ...Object.values(PERMISSIONS.RECENT_USAGE),
] as const

const readOnlyBusinessPermissions = [
  PERMISSIONS.BUSINESS_SCENE.READ,
  PERMISSIONS.BUSINESS_STAGE.READ,
  PERMISSIONS.PRODUCT.READ,
  PERMISSIONS.MATERIAL_TYPE.READ,
  PERMISSIONS.KNOWLEDGE_PACKAGE.READ,
  PERMISSIONS.FILE_ASSET.READ,
  PERMISSIONS.FILE_VERSION.READ,
  PERMISSIONS.PACKAGE_FILE.READ,
] as const

export const ROLE_SEED_DEFINITIONS: readonly RoleSeedDefinition[] = [
  {
    code: 'system-admin',
    name: '系统管理员',
    description: '拥有企业知识工作台当前阶段全部权限，用于系统管理和开发验证。',
    roleType: 'SYSTEM',
    isSystem: true,
    sortOrder: 100,
    permissionCodes: ALL_PERMISSION_CODES,
  },
  {
    code: 'knowledge-admin',
    name: '知识管理员',
    description: '管理业务配置、知识资产、检索、收藏和最近使用，不管理系统用户与权限。',
    roleType: 'SYSTEM',
    isSystem: true,
    sortOrder: 200,
    permissionCodes: [
      ...businessConfigurationPermissions,
      ...knowledgeAssetPermissions,
      PERMISSIONS.SEARCH.EXECUTE,
      ...behaviorPermissions,
    ],
  },
  {
    code: 'knowledge-user',
    name: '知识使用者',
    description: '查看业务配置和知识资产，执行检索，并使用收藏与最近使用。',
    roleType: 'SYSTEM',
    isSystem: true,
    sortOrder: 300,
    permissionCodes: [
      ...readOnlyBusinessPermissions,
      PERMISSIONS.SEARCH.EXECUTE,
      ...behaviorPermissions,
    ],
  },
]

export const DEVELOPMENT_USER_SEEDS = [
  {
    username: 'dev-system-admin',
    displayName: '开发系统管理员',
    userType: DEVELOPMENT_USER_TYPE,
    status: 'ACTIVE',
    roleCodes: ['system-admin'],
  },
  {
    username: 'dev-knowledge-admin',
    displayName: '开发知识管理员',
    userType: DEVELOPMENT_USER_TYPE,
    status: 'ACTIVE',
    roleCodes: ['knowledge-admin'],
  },
  {
    username: 'dev-knowledge-user',
    displayName: '开发知识使用者',
    userType: DEVELOPMENT_USER_TYPE,
    status: 'ACTIVE',
    roleCodes: ['knowledge-user'],
  },
  {
    username: 'dev-no-permission',
    displayName: '开发无权限用户',
    userType: DEVELOPMENT_USER_TYPE,
    status: 'ACTIVE',
    roleCodes: [],
  },
  {
    username: 'dev-disabled-user',
    displayName: '开发禁用用户',
    userType: DEVELOPMENT_USER_TYPE,
    status: 'DISABLED',
    roleCodes: [],
  },
  {
    username: 'dev-locked-user',
    displayName: '开发锁定用户',
    userType: DEVELOPMENT_USER_TYPE,
    status: 'LOCKED',
    roleCodes: [],
  },
] as const
