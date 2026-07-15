import { IsUUID } from 'class-validator'

export class FileAssetParamDto {
  @IsUUID()
  id!: string
}
