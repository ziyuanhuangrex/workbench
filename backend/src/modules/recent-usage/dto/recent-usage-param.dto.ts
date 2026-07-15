import { IsUUID } from 'class-validator'

export class RecentUsageParamDto {
  @IsUUID()
  id!: string
}
