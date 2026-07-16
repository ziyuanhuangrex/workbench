import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator'

export class BatchRevokeRolePermissionsDto {
  @IsUUID()
  roleId!: string

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  permissionIds!: string[]
}
