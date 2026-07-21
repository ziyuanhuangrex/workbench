import { IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { RoleType } from './create-role.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class ListRolesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(['SYSTEM', 'BUSINESS', 'CUSTOM'])
  roleType?: RoleType

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isSystem?: boolean

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isEnabled?: boolean

  @IsOptional()
  @IsString()
  @IsIn(['code', 'name', 'roleType', 'isSystem', 'sortOrder', 'createdAt', 'updatedAt'])
  sortBy: 'code' | 'name' | 'roleType' | 'isSystem' | 'sortOrder' | 'createdAt' | 'updatedAt' = 'sortOrder'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc'
}
