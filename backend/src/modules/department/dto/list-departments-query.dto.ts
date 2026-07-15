import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'

export class ListDepartmentsQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsUUID()
  parentId?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  level?: number

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled?: boolean

  @IsOptional()
  @IsString()
  @IsIn(['code', 'name', 'level', 'sortOrder', 'createdAt', 'updatedAt'])
  sortBy: 'code' | 'name' | 'level' | 'sortOrder' | 'createdAt' | 'updatedAt' = 'sortOrder'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc'
}
