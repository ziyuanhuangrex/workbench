import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { FILE_ASSET_STATUSES, FileAssetStatus } from './create-file-asset.dto'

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
  @Type(() => Boolean)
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
