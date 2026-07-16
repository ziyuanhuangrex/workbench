import { Transform } from 'class-transformer'
import { ArrayMaxSize, ArrayMinSize, IsArray, IsOptional, IsString, IsUUID, Length } from 'class-validator'

export class BatchGrantRolePermissionsDto {
  @IsUUID()
  roleId!: string

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  permissionIds!: string[]

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  grantedBy!: string

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  note?: string
}
