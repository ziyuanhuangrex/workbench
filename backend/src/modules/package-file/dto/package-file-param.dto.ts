import { IsUUID } from 'class-validator'

export class PackageFileParamDto {
  @IsUUID()
  id!: string
}
