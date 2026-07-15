import { Type } from 'class-transformer'
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Min } from 'class-validator'

export class CreateFileVersionDto {
  @IsUUID()
  fileAssetId!: string

  @Type(() => Number)
  @IsInt()
  @Min(1)
  versionNumber!: number

  @IsString()
  @Length(1, 255)
  originalFilename!: string

  @IsString()
  @Length(1, 32)
  extension!: string

  @IsString()
  @Length(1, 128)
  mimeType!: string

  @IsString()
  @Matches(/^\d+$/)
  size!: string

  @IsString()
  @Length(1, 32)
  storageType!: string

  @IsString()
  @Length(1, 512)
  storageKey!: string

  @IsOptional()
  @IsString()
  @Length(0, 128)
  checksum?: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  changeLog?: string

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isCurrent?: boolean = false

  @IsString()
  @Length(1, 128)
  createdBy!: string
}
