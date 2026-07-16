import { PermissionMatchMode } from '../permission-match-mode.enum'

export interface RequiredPermissionsMetadata {
  permissions: readonly string[]
  mode: PermissionMatchMode
}
