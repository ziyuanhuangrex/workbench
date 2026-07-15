import { IsUUID } from 'class-validator'

export class DepartmentParamDto {
  @IsUUID()
  id!: string
}
