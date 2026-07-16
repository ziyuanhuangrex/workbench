import { Injectable } from '@nestjs/common'
import { Prisma, Role, User, UserRole } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const userRoleSelect = {
  id: true,
  userId: true,
  roleId: true,
  assignedBy: true,
  note: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  version: true,
  user: {
    select: {
      id: true,
      username: true,
      displayName: true,
      departmentId: true,
      userType: true,
      status: true,
      isSystem: true,
      department: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  },
  role: {
    select: {
      id: true,
      code: true,
      name: true,
      roleType: true,
      isSystem: true,
      isEnabled: true,
    },
  },
} satisfies Prisma.UserRoleSelect

export type UserRoleRecord = Prisma.UserRoleGetPayload<{
  select: typeof userRoleSelect
}>

@Injectable()
export class UserRoleRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  private getClient(client?: Prisma.TransactionClient): Prisma.TransactionClient | DatabaseService {
    return client ?? this.databaseService
  }

  async count(where: Prisma.UserRoleWhereInput): Promise<number> {
    return this.databaseService.userRole.count({ where })
  }

  async findMany(params: {
    where: Prisma.UserRoleWhereInput
    orderBy: Prisma.UserRoleOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<UserRoleRecord[]> {
    return this.databaseService.userRole.findMany({
      ...params,
      select: userRoleSelect,
    })
  }

  async findActiveById(id: string, client?: Prisma.TransactionClient): Promise<UserRole | null> {
    return this.getClient(client).userRole.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveRecordById(id: string, client?: Prisma.TransactionClient): Promise<UserRoleRecord | null> {
    return this.getClient(client).userRole.findFirst({
      where: {
        id,
        deletedAt: null,
        user: {
          deletedAt: null,
        },
        role: {
          deletedAt: null,
        },
      },
      select: userRoleSelect,
    })
  }

  async findUserById(id: string, client?: Prisma.TransactionClient): Promise<User | null> {
    return this.getClient(client).user.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findRoleById(id: string, client?: Prisma.TransactionClient): Promise<Role | null> {
    return this.getClient(client).role.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findRolesByIds(ids: string[], client?: Prisma.TransactionClient): Promise<Role[]> {
    return this.getClient(client).role.findMany({
      where: {
        id: {
          in: ids,
        },
        deletedAt: null,
      },
    })
  }

  async findActiveByUserAndRoleIds(
    userId: string,
    roleIds: string[],
    client?: Prisma.TransactionClient,
  ): Promise<UserRoleRecord[]> {
    return this.getClient(client).userRole.findMany({
      where: {
        userId,
        roleId: {
          in: roleIds,
        },
        deletedAt: null,
      },
      select: userRoleSelect,
    })
  }

  async findRelationsByUserAndRoleIds(
    userId: string,
    roleIds: string[],
    client?: Prisma.TransactionClient,
  ): Promise<UserRoleRecord[]> {
    return this.getClient(client).userRole.findMany({
      where: {
        userId,
        roleId: {
          in: roleIds,
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: userRoleSelect,
    })
  }

  async findActiveByUserAndRole(
    userId: string,
    roleId: string,
    client?: Prisma.TransactionClient,
  ): Promise<UserRoleRecord | null> {
    return this.getClient(client).userRole.findFirst({
      where: {
        userId,
        roleId,
        deletedAt: null,
      },
      select: userRoleSelect,
    })
  }

  async findAnyByUserAndRole(
    userId: string,
    roleId: string,
    client?: Prisma.TransactionClient,
  ): Promise<UserRoleRecord | null> {
    return this.getClient(client).userRole.findFirst({
      where: {
        userId,
        roleId,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: userRoleSelect,
    })
  }

  async create(data: Prisma.UserRoleCreateInput, client?: Prisma.TransactionClient): Promise<UserRoleRecord> {
    return this.getClient(client).userRole.create({
      data,
      select: userRoleSelect,
    })
  }

  async restore(
    id: string,
    data: Pick<Prisma.UserRoleUpdateInput, 'assignedBy' | 'note' | 'expiresAt'>,
    client?: Prisma.TransactionClient,
  ): Promise<UserRoleRecord> {
    return this.getClient(client).userRole.update({
      where: {
        id,
      },
      data: {
        ...data,
        deletedAt: null,
        version: {
          increment: 1,
        },
      },
      select: userRoleSelect,
    })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.UserRoleUpdateInput): Promise<number> {
    const result = await this.databaseService.userRole.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        ...data,
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async softDeleteWithVersion(id: string, version: number, client?: Prisma.TransactionClient): Promise<number> {
    const result = await this.getClient(client).userRole.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async softDeleteByIds(ids: string[], client?: Prisma.TransactionClient): Promise<number> {
    if (ids.length === 0) {
      return 0
    }

    const result = await this.getClient(client).userRole.updateMany({
      where: {
        id: {
          in: ids,
        },
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async findCurrentRolesByUserId(userId: string, now: Date): Promise<UserRoleRecord[]> {
    return this.databaseService.userRole.findMany({
      where: {
        userId,
        deletedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        user: {
          deletedAt: null,
          status: 'ACTIVE',
        },
        role: {
          deletedAt: null,
          isEnabled: true,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: userRoleSelect,
    })
  }

  async findCurrentUsersByRoleId(roleId: string, now: Date): Promise<UserRoleRecord[]> {
    return this.databaseService.userRole.findMany({
      where: {
        roleId,
        deletedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        user: {
          deletedAt: null,
          status: 'ACTIVE',
        },
        role: {
          deletedAt: null,
          isEnabled: true,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: userRoleSelect,
    })
  }
}
