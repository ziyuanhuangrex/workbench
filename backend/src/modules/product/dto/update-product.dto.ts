import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Length, Max, Min } from 'class-validator'

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @Length(1, 64)
  category?: string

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
