import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator'
import { KNOWLEDGE_PACKAGE_STATUSES, KnowledgePackageStatus } from './create-knowledge-package.dto'

export class UpdateKnowledgePackageDto {
  @IsOptional()
  @IsString()
  @Length(2, 64)
  @Matches(/^[a-zA-Z0-9_-]+$/)
  code?: string

  @IsOptional()
  @IsString()
  @Length(1, 160)
  name?: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string

  @IsOptional()
  @IsString()
  @Length(1, 120)
  owner?: string

  @IsOptional()
  @IsString()
  @IsIn(KNOWLEDGE_PACKAGE_STATUSES)
  status?: KnowledgePackageStatus

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999999)
  sortOrder?: number

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled?: boolean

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

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
