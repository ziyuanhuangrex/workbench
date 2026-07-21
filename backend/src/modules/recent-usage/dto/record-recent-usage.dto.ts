import { IsUUID } from 'class-validator'

export class RecordRecentUsageDto {
  @IsUUID()
  knowledgePackageId!: string
}
