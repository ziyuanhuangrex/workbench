import { IsUUID } from 'class-validator'

export class UserRoleParamDto {
  @IsUUID()
  id!: string
}

export class UserRoleUserParamDto {
  @IsUUID()
  userId!: string
}

export class UserRoleRoleParamDto {
  @IsUUID()
  roleId!: string
}
