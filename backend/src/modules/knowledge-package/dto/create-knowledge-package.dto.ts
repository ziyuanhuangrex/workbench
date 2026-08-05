import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator'

export const KNOWLEDGE_PACKAGE_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const
export type KnowledgePackageStatus = (typeof KNOWLEDGE_PACKAGE_STATUSES)[number]

export class CreateKnowledgePackageDto {
  @IsString()
  @Length(2, 64)
  @Matches(/^[a-zA-Z0-9_-]+$/)
  code!: string

  @IsString()
  @Length(1, 160)
  name!: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string

  @IsString()
  @Length(1, 120)
  owner!: string

  @IsOptional()
  @IsString()
  @IsIn(KNOWLEDGE_PACKAGE_STATUSES)
  status: KnowledgePackageStatus = 'DRAFT'

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999999)
  sortOrder = 0

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled = true

  @IsUUID()
  businessSceneId!: string

  @IsOptional()
  @IsUUID()
  businessStageId?: string | null

  @IsUUID()
  productId!: string

  @IsOptional()
  @IsUUID()
  materialTypeId?: string | null
}
