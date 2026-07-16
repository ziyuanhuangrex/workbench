import { Type } from 'class-transformer'
import { IsInt, IsPositive } from 'class-validator'

export class DeleteUserRoleQueryDto {
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  version!: number
}
