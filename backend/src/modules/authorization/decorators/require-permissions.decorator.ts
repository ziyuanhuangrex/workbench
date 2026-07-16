import { SetMetadata } from '@nestjs/common'
import { REQUIRED_PERMISSIONS_METADATA } from '../authorization.constants'
import { RequiredPermissionsMetadata } from '../interfaces/required-permissions.interface'
import { PermissionMatchMode } from '../permission-match-mode.enum'

export const RequirePermissions = (metadata: {
  permissions: readonly string[]
  mode?: PermissionMatchMode
}): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRED_PERMISSIONS_METADATA, {
    permissions: [...new Set(metadata.permissions)],
    mode: metadata.mode ?? PermissionMatchMode.ALL,
  } satisfies RequiredPermissionsMetadata)
