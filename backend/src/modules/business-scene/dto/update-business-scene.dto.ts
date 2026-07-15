import { Type } from 'class-transformer'
import { IsBoolean, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator'

export class UpdateBusinessSceneDto {
  @IsOptional()
  @IsString()
  @Length(2, 64)
  @Matches(/^[a-zA-Z0-9_-]+$/)
  code?: string

  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string

  @IsOptional()
  @IsString()
  @Length(0, 500)
  description?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999999)
  sortOrder?: number

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled?: boolean

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
