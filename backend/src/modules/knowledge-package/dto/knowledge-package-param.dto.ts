import { IsUUID } from 'class-validator'

export class KnowledgePackageParamDto {
  @IsUUID()
  id!: string
}
