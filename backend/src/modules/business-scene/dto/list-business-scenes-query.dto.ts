import { IsIn, IsOptional, IsString } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'

export class ListBusinessScenesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @IsIn(['code', 'name', 'sortOrder', 'createdAt', 'updatedAt'])
  sortBy: 'code' | 'name' | 'sortOrder' | 'createdAt' | 'updatedAt' = 'sortOrder'

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc'
}
