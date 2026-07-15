import { IsIn, IsOptional, IsString, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'

export class ListProductsQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  keyword?: string

  @IsOptional()
  @IsString()
  @Length(1, 64)
  category?: string

  @IsOptional()
  @IsString()
  @IsIn(['code', 'name', 'category', 'sortOrder', 'createdAt', 'updatedAt'])
  sortBy: 'code' | 'name' | 'category' | 'sortOrder' | 'createdAt' | 'updatedAt' = 'sortOrder'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc'
}
