import { IsUUID } from 'class-validator'

export class BusinessSceneParamDto {
  @IsUUID()
  id!: string
}
