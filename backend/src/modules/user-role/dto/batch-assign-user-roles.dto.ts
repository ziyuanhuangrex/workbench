import { Transform } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator'

export class BatchAssignUserRolesDto {
  @IsUUID()
  userId!: string

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  roleIds!: string[]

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
