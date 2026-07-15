import { Type } from 'class-transformer'
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator'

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

  @IsString()
  @Length(1, 128)
  createdBy!: string
}
