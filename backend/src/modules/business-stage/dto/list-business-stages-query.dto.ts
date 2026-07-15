import { IsIn, IsOptional, IsString, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'

export class ListBusinessStagesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @IsIn(['code', 'name', 'sortOrder', 'createdAt', 'updatedAt'])
  sortBy: 'code' | 'name' | 'sortOrder' | 'createdAt' | 'updatedAt' = 'sortOrder'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc'
}
