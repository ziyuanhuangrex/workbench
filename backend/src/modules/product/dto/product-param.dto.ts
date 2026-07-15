import { IsUUID } from 'class-validator'

export class ProductParamDto {
  @IsUUID()
  id!: string
}
