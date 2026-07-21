import { IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { FILE_ASSET_STATUSES, FileAssetStatus } from './create-file-asset.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class ListFileAssetsQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(FILE_ASSET_STATUSES)
  status?: FileAssetStatus

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isEnabled?: boolean

  @IsOptional()
  @IsString()
  @IsIn(['name', 'originalFilename', 'extension', 'mimeType', 'status', 'size', 'createdAt', 'updatedAt'])
  sortBy: 'name' | 'originalFilename' | 'extension' | 'mimeType' | 'status' | 'size' | 'createdAt' | 'updatedAt' =
    'createdAt'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
