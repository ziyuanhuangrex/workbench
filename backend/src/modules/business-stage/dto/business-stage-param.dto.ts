import { IsUUID } from 'class-validator'

export class BusinessStageParamDto {
  @IsUUID()
  id!: string
}
