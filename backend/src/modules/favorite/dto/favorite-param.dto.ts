import { IsUUID } from 'class-validator'

export class FavoriteParamDto {
  @IsUUID()
  id!: string
}
