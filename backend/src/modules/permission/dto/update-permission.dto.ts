import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator'
import { PermissionScope, PermissionType } from './create-permission.dto'

export class UpdatePermissionDto {
  @IsOptional()
  @IsString()
  @Length(1, 128)
  name?: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string

  @IsOptional()
  @IsString()
  @IsIn(['GLOBAL', 'DEPARTMENT', 'SELF', 'RESOURCE'])
  scope?: PermissionScope

  @IsOptional()
  @IsString()
  @IsIn(['API', 'MENU', 'BUTTON', 'DATA'])
  permissionType?: PermissionType

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled?: boolean

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  sortOrder?: number

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
