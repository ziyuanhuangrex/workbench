import { IsUUID } from 'class-validator'

export class FileVersionParamDto {
  @IsUUID()
  id!: string
}
