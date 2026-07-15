import { IsUUID } from 'class-validator'

export class MaterialTypeParamDto {
  @IsUUID()
  id!: string
}
