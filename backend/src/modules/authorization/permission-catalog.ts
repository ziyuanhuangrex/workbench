export interface PermissionDefinition {
  code: string
  name: string
  description: string
  module: string
  action: string
  sortOrder: number
}

export const PERMISSIONS = {
  DEPARTMENT: {
    READ: 'department:read',
    CREATE: 'department:create',
    UPDATE: 'department:update',
    DELETE: 'department:delete',
  },
  ROLE: {
    READ: 'role:read',
    CREATE: 'role:create',
    UPDATE: 'role:update',
    DELETE: 'role:delete',
  },
  PERMISSION: {
    READ: 'permission:read',
    CREATE: 'permission:create',
    UPDATE: 'permission:update',
    DELETE: 'permission:delete',
  },
  ROLE_PERMISSION: {
    READ: 'role-permission:read',
    CREATE: 'role-permission:create',
    UPDATE: 'role-permission:update',
    DELETE: 'role-permission:delete',
  },
  USER: {
    READ: 'user:read',
    CREATE: 'user:create',
    UPDATE: 'user:update',
    DELETE: 'user:delete',
  },
  USER_ROLE: {
    READ: 'user-role:read',
    CREATE: 'user-role:create',
    UPDATE: 'user-role:update',
    DELETE: 'user-role:delete',
  },
  BUSINESS_SCENE: {
    READ: 'business-scene:read',
    CREATE: 'business-scene:create',
    UPDATE: 'business-scene:update',
    DELETE: 'business-scene:delete',
  },
  BUSINESS_STAGE: {
    READ: 'business-stage:read',
    CREATE: 'business-stage:create',
    UPDATE: 'business-stage:update',
    DELETE: 'business-stage:delete',
  },
  PRODUCT: {
    READ: 'product:read',
    CREATE: 'product:create',
    UPDATE: 'product:update',
    DELETE: 'product:delete',
  },
  MATERIAL_TYPE: {
    READ: 'material-type:read',
    CREATE: 'material-type:create',
    UPDATE: 'material-type:update',
    DELETE: 'material-type:delete',
  },
  KNOWLEDGE_PACKAGE: {
    READ: 'knowledge-package:read',
    CREATE: 'knowledge-package:create',
    UPDATE: 'knowledge-package:update',
    DELETE: 'knowledge-package:delete',
  },
  FILE_ASSET: {
    READ: 'file-asset:read',
    CREATE: 'file-asset:create',
    UPDATE: 'file-asset:update',
    DELETE: 'file-asset:delete',
  },
  FILE_VERSION: {
    READ: 'file-version:read',
    CREATE: 'file-version:create',
    UPDATE: 'file-version:update',
    DELETE: 'file-version:delete',
  },
  PACKAGE_FILE: {
    READ: 'package-file:read',
    CREATE: 'package-file:create',
    UPDATE: 'package-file:update',
    DELETE: 'package-file:delete',
  },
  FAVORITE: {
    READ: 'favorite:read',
    CREATE: 'favorite:create',
    DELETE: 'favorite:delete',
  },
  RECENT_USAGE: {
    READ: 'recent-usage:read',
    CREATE: 'recent-usage:create',
    DELETE: 'recent-usage:delete',
  },
  SEARCH: {
    EXECUTE: 'search:execute',
  },
  OPERATION_AUDIT: {
    READ: 'operation-audit:read',
  },
} as const

const CRUD_ACTION_NAMES = {
  READ: '查看',
  CREATE: '创建',
  UPDATE: '更新',
  DELETE: '删除',
} as const

const RESOURCE_NAMES = {
  DEPARTMENT: '部门',
  ROLE: '角色',
  PERMISSION: '权限',
  ROLE_PERMISSION: '角色权限',
  USER: '用户',
  USER_ROLE: '用户角色',
  BUSINESS_SCENE: '业务场景',
  BUSINESS_STAGE: '业务阶段',
  PRODUCT: '产品',
  MATERIAL_TYPE: '材料类型',
  KNOWLEDGE_PACKAGE: '知识包',
  FILE_ASSET: '文件资产',
  FILE_VERSION: '文件版本',
  PACKAGE_FILE: '包内文件',
  FAVORITE: '收藏',
  RECENT_USAGE: '最近使用',
  SEARCH: '统一检索',
  OPERATION_AUDIT: '操作审计',
} as const

const SORT_ORDER_BASE = {
  DEPARTMENT: 100,
  ROLE: 200,
  PERMISSION: 300,
  ROLE_PERMISSION: 400,
  USER: 500,
  USER_ROLE: 600,
  BUSINESS_SCENE: 700,
  BUSINESS_STAGE: 800,
  PRODUCT: 900,
  MATERIAL_TYPE: 1000,
  KNOWLEDGE_PACKAGE: 1100,
  FILE_ASSET: 1200,
  FILE_VERSION: 1300,
  PACKAGE_FILE: 1400,
  FAVORITE: 1500,
  RECENT_USAGE: 1600,
  SEARCH: 1700,
  OPERATION_AUDIT: 1800,
} as const

const ACTION_SORT_OFFSET = {
  READ: 1,
  CREATE: 2,
  UPDATE: 3,
  DELETE: 4,
  EXECUTE: 1,
} as const

const permissionEntries = Object.entries(PERMISSIONS) as Array<
  [keyof typeof PERMISSIONS, Record<string, string>]
>

export const PERMISSION_DEFINITIONS: readonly PermissionDefinition[] = permissionEntries.flatMap(
  ([resourceKey, actions]) =>
    Object.entries(actions).map(([actionKey, code]) => {
      const action = actionKey.toLowerCase()
      const resourceName = RESOURCE_NAMES[resourceKey]
      const actionName =
        actionKey === 'EXECUTE' ? '执行' : CRUD_ACTION_NAMES[actionKey as keyof typeof CRUD_ACTION_NAMES]

      return {
        code,
        name: `${actionName}${resourceName}`,
        description:
          actionKey === 'EXECUTE'
            ? '执行统一知识检索'
            : `${actionName}${resourceName}列表、详情或相关操作`,
        module: code.split(':')[0],
        action,
        sortOrder: SORT_ORDER_BASE[resourceKey] + ACTION_SORT_OFFSET[actionKey as keyof typeof ACTION_SORT_OFFSET],
      }
    }),
)

export const ALL_PERMISSION_CODES = PERMISSION_DEFINITIONS.map((definition) => definition.code)
