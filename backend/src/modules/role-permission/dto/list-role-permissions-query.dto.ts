import { IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'

export class ListRolePermissionsQueryDto extends PageQueryDto {
  @IsOptional()
  @IsUUID()
  roleId?: string

  @IsOptional()
  @IsUUID()
  permissionId?: string

  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(['createdAt', 'updatedAt'])
  sortBy: 'createdAt' | 'updatedAt' = 'createdAt'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
