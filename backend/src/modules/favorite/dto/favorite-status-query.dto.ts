import { Transform } from 'class-transformer'
import { IsString, IsUUID, Length } from 'class-validator'

export class FavoriteStatusQueryDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  userKey!: string

  @IsUUID()
  knowledgePackageId!: string
}
