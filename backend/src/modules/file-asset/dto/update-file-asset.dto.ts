import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator'
import { FILE_ASSET_STATUSES, FileAssetStatus } from './create-file-asset.dto'

export class UpdateFileAssetDto {
  @IsOptional()
  @IsString()
  @Length(1, 160)
  name?: string

  @IsOptional()
  @IsString()
  @Length(1, 255)
  originalFilename?: string

  @IsOptional()
  @IsString()
  @Length(1, 32)
  extension?: string

  @IsOptional()
  @IsString()
  @Length(1, 120)
  mimeType?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  size?: number

  @IsOptional()
  @IsString()
  @Length(1, 32)
  storageType?: string

  @IsOptional()
  @IsString()
  @Length(1, 500)
  storageKey?: string

  @IsOptional()
  @IsString()
  @Length(0, 128)
  checksum?: string

  @IsOptional()
  @IsString()
  @IsIn(FILE_ASSET_STATUSES)
  status?: FileAssetStatus

  @IsOptional()
  @IsString()
  @Length(1, 120)
  owner?: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled?: boolean

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
