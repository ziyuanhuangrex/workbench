import { Type } from 'class-transformer'
import { IsBoolean, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator'

export class DepartmentTreeQueryDto {
  @IsOptional()
  @IsUUID()
  rootId?: string

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled?: boolean

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxDepth?: number
}
