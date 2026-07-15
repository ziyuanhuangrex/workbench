import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'

export class ListFileVersionsQueryDto extends PageQueryDto {
  @IsOptional()
  @IsUUID()
  fileAssetId?: string

  @IsOptional()
  @Type(() => Boolean)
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
