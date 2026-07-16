import { Type } from 'class-transformer'
import { IsInt, IsOptional, IsUUID, Min } from 'class-validator'

export class UpdateUserDepartmentDto {
  @IsOptional()
  @IsUUID()
  departmentId!: string | null

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
