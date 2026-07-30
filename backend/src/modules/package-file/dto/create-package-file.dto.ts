import { Type } from 'class-transformer'
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator'

export class CreatePackageFileDto {
  @IsUUID()
  knowledgePackageId!: string

  @IsUUID()
  fileAssetId!: string

  @IsOptional()
  @IsString()
  @Length(0, 255)
  displayName?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  sortOrder?: number = 0

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isRequired?: boolean = false

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  note?: string

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  tags?: string[] = []

  @IsString()
  @Length(1, 128)
  createdBy!: string
}
