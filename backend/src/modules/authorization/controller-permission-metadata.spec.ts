import 'reflect-metadata'
import { IS_PUBLIC_ROUTE } from '../auth/auth.constants'
import { AuthController } from '../auth/auth.controller'
import { BusinessSceneController } from '../business-scene/business-scene.controller'
import { BusinessStageController } from '../business-stage/business-stage.controller'
import { DepartmentController } from '../department/department.controller'
import { FavoriteController } from '../favorite/favorite.controller'
import { FileAssetController } from '../file-asset/file-asset.controller'
import { FileVersionController } from '../file-version/file-version.controller'
import { HealthController } from '../health/health.controller'
import { KnowledgePackageController } from '../knowledge-package/knowledge-package.controller'
import { MaterialTypeController } from '../material-type/material-type.controller'
import { OperationAuditController } from '../operation-audit/operation-audit.controller'
import { PackageFileController } from '../package-file/package-file.controller'
import { PermissionController } from '../permission/permission.controller'
import { ProductController } from '../product/product.controller'
import { RecentUsageController } from '../recent-usage/recent-usage.controller'
import { RolePermissionController } from '../role-permission/role-permission.controller'
import { RoleController } from '../role/role.controller'
import { SearchController } from '../search/search.controller'
import { SystemController } from '../system/system.controller'
import { UserRoleController } from '../user-role/user-role.controller'
import { UserController } from '../user/user.controller'
import { REQUIRED_PERMISSIONS_METADATA } from './authorization.constants'
import { PERMISSIONS } from './permission-catalog'
import { ALL_PERMISSION_CODES } from './permission-catalog'
import { RequiredPermissionsMetadata } from './interfaces/required-permissions.interface'

interface ControllerMethodExpectation {
  controller: ControllerClass
  methodName: string
  permissions: readonly string[]
}

interface ControllerClass {
  prototype: object
}

const protectedControllerExpectations: readonly ControllerMethodExpectation[] = [
  ...crud(BusinessSceneController, 'BUSINESS_SCENE'),
  ...crud(BusinessStageController, 'BUSINESS_STAGE'),
  ...crud(ProductController, 'PRODUCT'),
  ...crud(MaterialTypeController, 'MATERIAL_TYPE'),
  ...crud(KnowledgePackageController, 'KNOWLEDGE_PACKAGE'),
  ...crud(FileAssetController, 'FILE_ASSET'),
  ...crud(FileVersionController, 'FILE_VERSION', { setCurrent: 'UPDATE' }),
  ...crud(PackageFileController, 'PACKAGE_FILE', { reorder: 'UPDATE' }),
  { controller: OperationAuditController, methodName: 'list', permissions: [PERMISSIONS.OPERATION_AUDIT.READ] },
  ...crud(DepartmentController, 'DEPARTMENT', { tree: 'READ', move: 'UPDATE' }),
  ...crud(RoleController, 'ROLE'),
  ...crud(PermissionController, 'PERMISSION'),
  ...crud(UserController, 'USER', { updateDepartment: 'UPDATE', updateStatus: 'UPDATE' }),
  ...methods(UserRoleController, PERMISSIONS.USER_ROLE, {
    list: 'READ',
    findCurrentRolesByUserId: 'READ',
    findCurrentUsersByRoleId: 'READ',
    findById: 'READ',
    assign: 'CREATE',
    batchAssign: 'CREATE',
    batchRevoke: 'DELETE',
    update: 'UPDATE',
    revoke: 'DELETE',
  }),
  ...methods(RolePermissionController, PERMISSIONS.ROLE_PERMISSION, {
    list: 'READ',
    listByRole: 'READ',
    listByPermission: 'READ',
    findById: 'READ',
    grant: 'CREATE',
    batchGrant: 'CREATE',
    batchRevoke: 'DELETE',
    update: 'UPDATE',
    revoke: 'DELETE',
  }),
  ...methods(FavoriteController, PERMISSIONS.FAVORITE, {
    list: 'READ',
    getStatus: 'READ',
    findById: 'READ',
    create: 'CREATE',
    delete: 'DELETE',
  }),
  ...methods(RecentUsageController, PERMISSIONS.RECENT_USAGE, {
    list: 'READ',
    findById: 'READ',
    record: 'CREATE',
    clearByUser: 'DELETE',
    delete: 'DELETE',
  }),
  {
    controller: SearchController,
    methodName: 'searchKnowledgePackages',
    permissions: [PERMISSIONS.SEARCH.EXECUTE],
  },
]

describe('controller permission metadata', () => {
  it('protects target business controller methods with catalog permissions', () => {
    const catalogCodes = new Set(ALL_PERMISSION_CODES)

    for (const expectation of protectedControllerExpectations) {
      expect(isPublicClass(expectation.controller)).toBe(false)
      expect(isPublicMethod(expectation.controller, expectation.methodName)).toBe(false)

      const metadata = getRequiredPermissions(expectation.controller, expectation.methodName)

      expect(metadata?.permissions).toEqual(expectation.permissions)
      for (const permission of metadata?.permissions ?? []) {
        expect(catalogCodes.has(permission)).toBe(true)
      }
    }
  })

  it('keeps health and system demo endpoints public', () => {
    expect(isPublicClass(HealthController)).toBe(true)
    expect(isPublicClass(SystemController)).toBe(true)
    expect(getRequiredPermissions(HealthController, 'getHealth')).toBeUndefined()
    expect(getRequiredPermissions(SystemController, 'getPing')).toBeUndefined()
    expect(getRequiredPermissions(SystemController, 'getPaginationDemo')).toBeUndefined()
  })

  it('keeps auth/me authenticated without additional business permission metadata', () => {
    expect(isPublicClass(AuthController)).toBe(false)
    expect(isPublicMethod(AuthController, 'getMe')).toBe(false)
    expect(getRequiredPermissions(AuthController, 'getMe')).toBeUndefined()
  })
})

function crud(
  controller: ControllerClass,
  resourceKey: keyof typeof PERMISSIONS,
  extra: Record<string, 'READ' | 'CREATE' | 'UPDATE' | 'DELETE'> = {},
): ControllerMethodExpectation[] {
  const permissions = PERMISSIONS[resourceKey] as Record<string, string>
  const baseMethods: Record<string, 'READ' | 'CREATE' | 'UPDATE' | 'DELETE'> = {
    list: 'READ',
    findById: 'READ',
    create: 'CREATE',
    update: 'UPDATE',
    delete: 'DELETE',
    ...extra,
  }

  return Object.entries(baseMethods).map(([methodName, action]) => ({
    controller,
    methodName,
    permissions: [permissions[action]],
  }))
}

function methods(
  controller: ControllerClass,
  permissions: Record<string, string>,
  methodActions: Record<string, 'READ' | 'CREATE' | 'UPDATE' | 'DELETE'>,
): ControllerMethodExpectation[] {
  return Object.entries(methodActions).map(([methodName, action]) => ({
    controller,
    methodName,
    permissions: [permissions[action]],
  }))
}

function getRequiredPermissions(
  controller: ControllerClass,
  methodName: string,
): RequiredPermissionsMetadata | undefined {
  const handler = getHandler(controller, methodName)

  return Reflect.getMetadata(REQUIRED_PERMISSIONS_METADATA, handler) as RequiredPermissionsMetadata | undefined
}

function isPublicClass(controller: ControllerClass): boolean {
  return Reflect.getMetadata(IS_PUBLIC_ROUTE, controller) === true
}

function isPublicMethod(controller: ControllerClass, methodName: string): boolean {
  return Reflect.getMetadata(IS_PUBLIC_ROUTE, getHandler(controller, methodName)) === true
}

function getHandler(controller: ControllerClass, methodName: string): object {
  const prototype = controller.prototype as Record<string, unknown>
  const handler = prototype[methodName]

  expect(typeof handler).toBe('function')

  return handler as object
}
