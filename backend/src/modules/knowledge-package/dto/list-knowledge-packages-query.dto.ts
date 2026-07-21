import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { KNOWLEDGE_PACKAGE_STATUSES, KnowledgePackageStatus } from './create-knowledge-package.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class ListKnowledgePackagesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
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
  status?: KnowledgePackageStatus

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isEnabled?: boolean

  @IsOptional()
  @IsString()
  @IsIn(['code', 'name', 'status', 'sortOrder', 'createdAt', 'updatedAt'])
  sortBy: 'code' | 'name' | 'status' | 'sortOrder' | 'createdAt' | 'updatedAt' = 'sortOrder'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc'
}
