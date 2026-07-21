import { IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'

export class ListRecentUsagesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsUUID()
  knowledgePackageId?: string

  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(['lastUsedAt', 'useCount', 'createdAt', 'updatedAt'])
  sortBy: 'lastUsedAt' | 'useCount' | 'createdAt' | 'updatedAt' = 'lastUsedAt'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
