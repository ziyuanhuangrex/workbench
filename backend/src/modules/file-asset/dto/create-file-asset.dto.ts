import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator'

export const FILE_ASSET_STATUSES = ['ACTIVE', 'ARCHIVED', 'DISABLED'] as const
export type FileAssetStatus = (typeof FILE_ASSET_STATUSES)[number]

export class CreateFileAssetDto {
  @IsString()
  @Length(1, 160)
  name!: string

  @IsString()
  @Length(1, 255)
  originalFilename!: string

  @IsString()
  @Length(1, 32)
  extension!: string

  @IsString()
  @Length(1, 120)
  mimeType!: string

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  size!: number

  @IsString()
  @Length(1, 32)
  storageType!: string

  @IsString()
  @Length(1, 500)
  storageKey!: string

  @IsOptional()
  @IsString()
  @Length(0, 128)
  checksum?: string

  @IsOptional()
  @IsString()
  @IsIn(FILE_ASSET_STATUSES)
  status: FileAssetStatus = 'ACTIVE'

  @IsString()
  @Length(1, 120)
  owner!: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled = true
}
