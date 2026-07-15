import { Type } from 'class-transformer'
import { IsInt, Max, Min } from 'class-validator'

export class ReorderPackageFileDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  sortOrder!: number

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
