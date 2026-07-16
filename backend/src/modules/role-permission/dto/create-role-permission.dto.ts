import { Transform } from 'class-transformer'
import { IsOptional, IsString, IsUUID, Length } from 'class-validator'

export class CreateRolePermissionDto {
  @IsUUID()
  roleId!: string

  @IsUUID()
  permissionId!: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  grantedBy!: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  note?: string
}
