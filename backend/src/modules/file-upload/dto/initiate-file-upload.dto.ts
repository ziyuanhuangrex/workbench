import { Transform, Type } from 'class-transformer'
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Min } from 'class-validator'

export const DUPLICATE_RESOLUTIONS = ['CREATE_NEW'] as const
export type DuplicateResolution = (typeof DUPLICATE_RESOLUTIONS)[number]

export class InitiateFileUploadDto {
  @IsString()
  @Length(1, 255)
  originalFilename!: string

  @IsString()
  @Length(1, 128)
  mimeType!: string

  @Type(() => Number)
  @IsInt()
  @Min(1)
  size!: number

  @IsString()
  @Length(1, 32)
  @Matches(/^[a-zA-Z0-9_-]+$/)
  extension!: string

  @IsOptional()
  @IsString()
  @Length(0, 160)
  displayName?: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' && value.trim() === '' ? undefined : value)
  @IsUUID()
  targetFileAssetId?: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  changeLog?: string

  @IsOptional()
  @IsEnum(DUPLICATE_RESOLUTIONS)
  duplicateResolution?: DuplicateResolution
}
