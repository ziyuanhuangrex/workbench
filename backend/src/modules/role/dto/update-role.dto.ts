import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator'
import { MutableRoleType } from './create-role.dto'

export class UpdateRoleDto {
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
  @IsIn(['BUSINESS', 'CUSTOM'])
  roleType?: MutableRoleType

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
