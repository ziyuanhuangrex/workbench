import { Transform } from 'class-transformer'
import { IsBoolean, IsIn, IsOptional, IsString, Length, Matches } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { PERMISSION_KEY_PATTERN, PermissionScope, PermissionType } from './create-permission.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class ListPermissionsQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 64)
  @Matches(PERMISSION_KEY_PATTERN)
  module?: string

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 64)
  @Matches(PERMISSION_KEY_PATTERN)
  action?: string

  @IsOptional()
  @IsString()
  @IsIn(['GLOBAL', 'DEPARTMENT', 'SELF', 'RESOURCE'])
  scope?: PermissionScope

  @IsOptional()
  @IsString()
  @IsIn(['API', 'MENU', 'BUTTON', 'DATA'])
  permissionType?: PermissionType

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
  @IsIn(['code', 'name', 'module', 'action', 'scope', 'permissionType', 'isSystem', 'sortOrder', 'createdAt', 'updatedAt'])
  sortBy:
    | 'code'
    | 'name'
    | 'module'
    | 'action'
    | 'scope'
    | 'permissionType'
    | 'isSystem'
    | 'sortOrder'
    | 'createdAt'
    | 'updatedAt' = 'module'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc'
}
