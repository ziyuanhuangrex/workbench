import { IsUUID } from 'class-validator'

export class RolePermissionParamDto {
  @IsUUID()
  id!: string
}

export class RolePermissionRoleParamDto {
  @IsUUID()
  roleId!: string
}

export class RolePermissionPermissionParamDto {
  @IsUUID()
  permissionId!: string
}
