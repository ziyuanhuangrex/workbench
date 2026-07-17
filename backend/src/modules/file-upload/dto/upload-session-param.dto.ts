import { IsUUID } from 'class-validator'

export class UploadSessionParamDto {
  @IsUUID()
  sessionId!: string
}
