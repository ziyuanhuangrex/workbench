import { Type } from 'class-transformer'
import { IsInt, IsOptional, IsString, IsUUID, Length, Matches, Min } from 'class-validator'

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
  @IsUUID()
  targetFileAssetId?: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  changeLog?: string
}
