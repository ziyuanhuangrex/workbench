import { Type } from 'class-transformer'
import { IsInt, IsOptional, IsUUID, Min } from 'class-validator'

export class MoveDepartmentDto {
  @IsOptional()
  @IsUUID()
  parentId?: string | null

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
