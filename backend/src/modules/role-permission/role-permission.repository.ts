import { Injectable } from '@nestjs/common'
import { Permission, Prisma, Role, RolePermission } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const rolePermissionSelect = {
  id: true,
  roleId: true,
  permissionId: true,
  grantedBy: true,
  note: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  version: true,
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
  permission: {
    select: {
      id: true,
      code: true,
      name: true,
      module: true,
      action: true,
      scope: true,
      permissionType: true,
      isSystem: true,
      isEnabled: true,
    },
  },
} satisfies Prisma.RolePermissionSelect

export type RolePermissionRecord = Prisma.RolePermissionGetPayload<{
  select: typeof rolePermissionSelect
}>

@Injectable()
export class RolePermissionRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  private getClient(client?: Prisma.TransactionClient): Prisma.TransactionClient | DatabaseService {
    return client ?? this.databaseService
  }

  async count(where: Prisma.RolePermissionWhereInput): Promise<number> {
    return this.databaseService.rolePermission.count({ where })
  }

  async findMany(params: {
    where: Prisma.RolePermissionWhereInput
    orderBy: Prisma.RolePermissionOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<RolePermissionRecord[]> {
    return this.databaseService.rolePermission.findMany({
      ...params,
      select: rolePermissionSelect,
    })
  }

  async findActiveById(id: string, client?: Prisma.TransactionClient): Promise<RolePermission | null> {
    return this.getClient(client).rolePermission.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveRecordById(id: string, client?: Prisma.TransactionClient): Promise<RolePermissionRecord | null> {
    return this.getClient(client).rolePermission.findFirst({
      where: {
        id,
        deletedAt: null,
        role: {
          deletedAt: null,
        },
        permission: {
          deletedAt: null,
        },
      },
      select: rolePermissionSelect,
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

  async findPermissionById(id: string, client?: Prisma.TransactionClient): Promise<Permission | null> {
    return this.getClient(client).permission.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findPermissionsByIds(ids: string[], client?: Prisma.TransactionClient): Promise<Permission[]> {
    return this.getClient(client).permission.findMany({
      where: {
        id: {
          in: ids,
        },
        deletedAt: null,
      },
    })
  }

  async findActiveByRoleAndPermissionIds(
    roleId: string,
    permissionIds: string[],
    client?: Prisma.TransactionClient,
  ): Promise<RolePermissionRecord[]> {
    return this.getClient(client).rolePermission.findMany({
      where: {
        roleId,
        permissionId: {
          in: permissionIds,
        },
        deletedAt: null,
      },
      select: rolePermissionSelect,
    })
  }

  async softDeleteByIds(ids: string[], client?: Prisma.TransactionClient): Promise<number> {
    if (ids.length === 0) {
      return 0
    }

    const result = await this.getClient(client).rolePermission.updateMany({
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

  async findActiveByRoleAndPermission(
    roleId: string,
    permissionId: string,
    client?: Prisma.TransactionClient,
  ): Promise<RolePermissionRecord | null> {
    return this.getClient(client).rolePermission.findFirst({
      where: {
        roleId,
        permissionId,
        deletedAt: null,
      },
      select: rolePermissionSelect,
    })
  }

  async findAnyByRoleAndPermission(
    roleId: string,
    permissionId: string,
    client?: Prisma.TransactionClient,
  ): Promise<RolePermissionRecord | null> {
    return this.getClient(client).rolePermission.findFirst({
      where: {
        roleId,
        permissionId,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: rolePermissionSelect,
    })
  }

  async create(
    data: Prisma.RolePermissionCreateInput,
    client?: Prisma.TransactionClient,
  ): Promise<RolePermissionRecord> {
    return this.getClient(client).rolePermission.create({
      data,
      select: rolePermissionSelect,
    })
  }

  async restore(
    id: string,
    data: Pick<Prisma.RolePermissionUpdateInput, 'grantedBy' | 'note'>,
    client?: Prisma.TransactionClient,
  ): Promise<RolePermissionRecord> {
    return this.getClient(client).rolePermission.update({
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
      select: rolePermissionSelect,
    })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.RolePermissionUpdateInput): Promise<number> {
    const result = await this.databaseService.rolePermission.updateMany({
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
    const result = await this.getClient(client).rolePermission.updateMany({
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
}
