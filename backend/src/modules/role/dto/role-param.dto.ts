import { IsUUID } from 'class-validator'

export class RoleParamDto {
  @IsUUID()
  id!: string
}
