import { Transform } from 'class-transformer'
import { IsString, Length } from 'class-validator'

export class ClearRecentUsagesQueryDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  userKey!: string
}
