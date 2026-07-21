import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { KNOWLEDGE_PACKAGE_STATUSES, KnowledgePackageStatus } from '../../knowledge-package/dto/create-knowledge-package.dto'
import { FILE_ASSET_STATUSES, FileAssetStatus } from '../../file-asset/dto/create-file-asset.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class SearchKnowledgePackagesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  keyword?: string

  @IsOptional()
  @IsUUID()
  businessSceneId?: string

  @IsOptional()
  @IsUUID()
  businessStageId?: string

  @IsOptional()
  @IsUUID()
  productId?: string

  @IsOptional()
  @IsUUID()
  materialTypeId?: string

  @IsOptional()
  @IsString()
  @IsIn(KNOWLEDGE_PACKAGE_STATUSES)
  packageStatus?: KnowledgePackageStatus

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  packageIsEnabled?: boolean

  @IsOptional()
  @IsString()
  @IsIn(FILE_ASSET_STATUSES)
  fileStatus?: FileAssetStatus

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  fileIsEnabled?: boolean

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  hasFiles?: boolean

  @IsOptional()
  @IsString()
  @IsIn(['code', 'name', 'status', 'sortOrder', 'createdAt', 'updatedAt'])
  sortBy: 'code' | 'name' | 'status' | 'sortOrder' | 'createdAt' | 'updatedAt' = 'updatedAt'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
