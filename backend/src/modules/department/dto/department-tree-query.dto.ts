import { Type } from 'class-transformer'
import { IsBoolean, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator'
import { StrictBooleanQuery } from '../../../common/transformers/strict-boolean.transformer'

export class DepartmentTreeQueryDto {
  @IsOptional()
  @IsUUID()
  rootId?: string

  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  isEnabled?: boolean

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxDepth?: number
}
