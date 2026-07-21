import { Type } from 'class-transformer'
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Matches, Min } from 'class-validator'
import { NormalizeEmail } from '../../../common/transformers/normalize-email.transformer'
import { PHONE_PATTERN, UserType } from './create-user.dto'

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @Length(1, 128)
  displayName?: string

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
  @IsString()
  @IsIn(['INTERNAL', 'EXTERNAL', 'SERVICE'])
  userType?: UserType

  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number
}
