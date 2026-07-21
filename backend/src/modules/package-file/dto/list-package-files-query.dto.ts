import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class ListPackageFilesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsUUID()
  knowledgePackageId?: string

  @IsOptional()
  @IsUUID()
  fileAssetId?: string

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isRequired?: boolean

  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(['sortOrder', 'displayName', 'createdAt', 'updatedAt'])
  sortBy: 'sortOrder' | 'displayName' | 'createdAt' | 'updatedAt' = 'sortOrder'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc'
}
