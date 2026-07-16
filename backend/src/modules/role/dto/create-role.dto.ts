import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator'

export type MutableRoleType = 'BUSINESS' | 'CUSTOM'
export type RoleType = 'SYSTEM' | MutableRoleType

export class CreateRoleDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 64)
  @Matches(/^[a-zA-Z0-9_-]+$/)
  code!: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  name!: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string

  @IsOptional()
  @IsString()
  @IsIn(['BUSINESS', 'CUSTOM'])
  roleType?: MutableRoleType = 'CUSTOM'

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
