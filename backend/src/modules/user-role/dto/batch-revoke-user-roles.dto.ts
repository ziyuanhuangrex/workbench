import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator'

export class BatchRevokeUserRolesDto {
  @IsUUID()
  userId!: string

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  roleIds!: string[]
}
