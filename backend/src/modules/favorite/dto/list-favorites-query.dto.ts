import { Transform } from 'class-transformer'
import { IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'

export class ListFavoritesQueryDto extends PageQueryDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  userKey?: string

  @IsOptional()
  @IsUUID()
  knowledgePackageId?: string

  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(['createdAt', 'updatedAt'])
  sortBy: 'createdAt' | 'updatedAt' = 'createdAt'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
