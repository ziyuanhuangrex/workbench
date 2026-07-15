import { Type } from 'class-transformer'
import { IsBoolean, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator'

export class UpdatePackageFileDto {
  @IsOptional()
  @IsString()
  @Length(0, 255)
  displayName?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  sortOrder?: number

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isRequired?: boolean

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  note?: string

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
