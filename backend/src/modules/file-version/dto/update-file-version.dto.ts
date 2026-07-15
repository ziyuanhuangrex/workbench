import { Type } from 'class-transformer'
import { IsInt, IsOptional, IsString, Length, Matches, Min } from 'class-validator'

export class UpdateFileVersionDto {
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
  @Length(1, 128)
  mimeType?: string

  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  size?: string

  @IsOptional()
  @IsString()
  @Length(1, 32)
  storageType?: string

  @IsOptional()
  @IsString()
  @Length(1, 512)
  storageKey?: string

  @IsOptional()
  @IsString()
  @Length(0, 128)
  checksum?: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  changeLog?: string

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
