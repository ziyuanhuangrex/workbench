import { Transform, Type } from 'class-transformer'
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Length, Matches, Max, Min, ValidateBy, ValidationOptions } from 'class-validator'

function IsSafeProductText(validationOptions?: ValidationOptions): PropertyDecorator {
  return ValidateBy({
    name: 'isSafeProductText',
    validator: {
      validate(value: unknown) {
        if (typeof value !== 'string' || value.includes('<') || value.includes('>')) return false
        return Array.from(value).every((character) => {
          const code = character.charCodeAt(0)
          return code >= 32 && code !== 127
        })
      },
      defaultMessage: () => 'must not contain HTML delimiters or control characters',
    },
  }, validationOptions)
}

export class CreateProductDto {
  @IsString()
  @Length(2, 64)
  @Matches(/^[a-zA-Z0-9_-]+$/)
  code!: string

  @IsString()
  @Length(1, 120)
  name!: string

  @IsString()
  @IsIn(['iaas', 'paas', 'saas'])
  ipsId!: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @Length(1, 64)
  @IsSafeProductText()
  category!: string

  @IsOptional()
  @IsString()
  @Length(0, 500)
  description?: string

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(0, 120)
  owner?: string

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(32)
  @IsString({ each: true })
  @Length(1, 64, { each: true })
  @IsSafeProductText({ each: true })
  tags?: string[]

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999999)
  sortOrder = 0

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isEnabled = true
}
