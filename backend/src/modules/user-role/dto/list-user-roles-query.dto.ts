import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { UserStatus, UserType } from '../../user/dto/create-user.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class ListUserRolesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsUUID()
  userId?: string

  @IsOptional()
  @IsUUID()
  roleId?: string

  @IsOptional()
  @IsUUID()
  departmentId?: string

  @IsOptional()
  @IsString()
  @IsIn(['INTERNAL', 'EXTERNAL', 'SERVICE'])
  userType?: UserType

  @IsOptional()
  @IsString()
  @IsIn(['ACTIVE', 'DISABLED', 'LOCKED'])
  userStatus?: UserStatus

  @IsOptional()
  @IsString()
  @IsIn(['SYSTEM', 'BUSINESS', 'CUSTOM'])
  roleType?: 'SYSTEM' | 'BUSINESS' | 'CUSTOM'

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isSystemRole?: boolean

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  includeExpired: boolean = false

  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(['createdAt', 'updatedAt', 'expiresAt', 'username', 'displayName', 'roleCode', 'roleName'])
  sortBy: 'createdAt' | 'updatedAt' | 'expiresAt' | 'username' | 'displayName' | 'roleCode' | 'roleName' =
    'createdAt'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
