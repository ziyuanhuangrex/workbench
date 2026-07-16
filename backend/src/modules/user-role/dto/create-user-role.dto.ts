import { Transform } from 'class-transformer'
import { IsISO8601, IsOptional, IsString, IsUUID, Length } from 'class-validator'

export class CreateUserRoleDto {
  @IsUUID()
  userId!: string

  @IsUUID()
  roleId!: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  assignedBy!: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  note?: string

  @IsOptional()
  @IsISO8601()
  expiresAt?: string
}
