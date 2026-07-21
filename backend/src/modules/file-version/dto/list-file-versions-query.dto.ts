import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class ListFileVersionsQueryDto extends PageQueryDto {
  @IsOptional()
  @IsUUID()
  fileAssetId?: string

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isCurrent?: boolean

  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(['versionNumber', 'originalFilename', 'size', 'createdAt', 'updatedAt'])
  sortBy: 'versionNumber' | 'originalFilename' | 'size' | 'createdAt' | 'updatedAt' = 'versionNumber'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
