import { IsIn, IsOptional, IsString } from 'class-validator'
import { PageQueryDto } from './page-query.dto'

export class PaginationDemoQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  sortBy?: string

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc'
}
