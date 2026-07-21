import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import { UserStatus, UserType } from './create-user.dto'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class ListUsersQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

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
  status?: UserStatus

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isSystem?: boolean

  @IsOptional()
  @IsString()
  @IsIn(['username', 'displayName', 'email', 'userType', 'status', 'createdAt', 'updatedAt', 'departmentName'])
  sortBy:
    | 'username'
    | 'displayName'
    | 'email'
    | 'userType'
    | 'status'
    | 'createdAt'
    | 'updatedAt'
    | 'departmentName' = 'createdAt'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
