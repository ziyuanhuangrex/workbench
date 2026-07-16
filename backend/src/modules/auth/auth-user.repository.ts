import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const authUserSelect = {
  id: true,
  externalId: true,
  username: true,
  displayName: true,
  departmentId: true,
  userType: true,
  status: true,
  isSystem: true,
  deletedAt: true,
} satisfies Prisma.UserSelect

export type AuthUserRecord = Prisma.UserGetPayload<{
  select: typeof authUserSelect
}>

@Injectable()
export class AuthUserRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async findByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.databaseService.user.findFirst({
      where: {
        username,
      },
      select: authUserSelect,
    })
  }

  async findByExternalId(externalId: string): Promise<AuthUserRecord | null> {
    return this.databaseService.user.findFirst({
      where: {
        externalId,
      },
      select: authUserSelect,
    })
  }
}
