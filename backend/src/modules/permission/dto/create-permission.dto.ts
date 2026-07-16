import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator'

export type PermissionScope = 'GLOBAL' | 'DEPARTMENT' | 'SELF' | 'RESOURCE'
export type PermissionType = 'API' | 'MENU' | 'BUTTON' | 'DATA'

export const PERMISSION_KEY_PATTERN = /^[a-zA-Z0-9_-]+$/

export class CreatePermissionDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  name!: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 64)
  @Matches(PERMISSION_KEY_PATTERN)
  module!: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 64)
  @Matches(PERMISSION_KEY_PATTERN)
  action!: string

  @IsOptional()
  @IsString()
  @IsIn(['GLOBAL', 'DEPARTMENT', 'SELF', 'RESOURCE'])
  scope?: PermissionScope = 'GLOBAL'

  @IsOptional()
  @IsString()
  @IsIn(['API', 'MENU', 'BUTTON', 'DATA'])
  permissionType?: PermissionType = 'API'

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled?: boolean = true

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  sortOrder?: number = 0
}
