import { Type } from 'class-transformer'
import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator'

export class UpdateRolePermissionDto {
  @IsOptional()
  @IsString()
  @Length(0, 1000)
  note?: string

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
