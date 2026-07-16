import { IsUUID } from 'class-validator'

export class PermissionParamDto {
  @IsUUID()
  id!: string
}
