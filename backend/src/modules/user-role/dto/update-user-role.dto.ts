import { IsISO8601, IsInt, IsOptional, IsPositive, IsString, Length } from 'class-validator'

export class UpdateUserRoleDto {
  @IsOptional()
  @IsString()
  @Length(0, 1000)
  note?: string

  @IsOptional()
  @IsISO8601()
  expiresAt?: string | null

  @IsInt()
  @IsPositive()
  version!: number
}
