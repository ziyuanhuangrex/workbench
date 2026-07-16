import { Type } from 'class-transformer'
import { IsIn, IsInt, IsString, Min } from 'class-validator'
import { UserStatus } from './create-user.dto'

export class UpdateUserStatusDto {
  @IsString()
  @IsIn(['ACTIVE', 'DISABLED', 'LOCKED'])
  status!: UserStatus

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
