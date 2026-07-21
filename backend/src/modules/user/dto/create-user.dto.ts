import { Transform } from 'class-transformer'
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator'
import { NormalizeEmail } from '../../../common/transformers/normalize-email.transformer'

export type UserType = 'INTERNAL' | 'EXTERNAL' | 'SERVICE'
export type UserStatus = 'ACTIVE' | 'DISABLED' | 'LOCKED'

export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/
export const PHONE_PATTERN = /^[0-9+\-()\s]+$/

export class CreateUserDto {
  @IsOptional()
  @IsString()
  @Length(0, 128)
  externalId?: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  @Matches(USERNAME_PATTERN)
  username!: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  displayName!: string

  @IsOptional()
  @NormalizeEmail()
  @IsEmail()
  @Length(0, 255)
  email?: string

  @IsOptional()
  @IsString()
  @Length(0, 32)
  @Matches(PHONE_PATTERN)
  phone?: string

  @IsOptional()
  @IsString()
  @Length(0, 64)
  employeeNumber?: string

  @IsOptional()
  @IsUUID()
  departmentId?: string

  @IsOptional()
  @IsString()
  @IsIn(['INTERNAL', 'EXTERNAL', 'SERVICE'])
  userType?: UserType = 'INTERNAL'

  @IsOptional()
  @IsString()
  @IsIn(['ACTIVE', 'DISABLED'])
  status?: Exclude<UserStatus, 'LOCKED'> = 'ACTIVE'
}
