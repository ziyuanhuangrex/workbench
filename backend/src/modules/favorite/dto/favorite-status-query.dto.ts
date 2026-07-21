import { IsUUID } from 'class-validator'

export class FavoriteStatusQueryDto {
  @IsUUID()
  knowledgePackageId!: string
}
