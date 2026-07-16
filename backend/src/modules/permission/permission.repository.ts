import { Injectable } from '@nestjs/common'
import { Permission, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class PermissionRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.PermissionWhereInput): Promise<number> {
    return this.databaseService.permission.count({ where })
  }

  async findMany(params: {
    where: Prisma.PermissionWhereInput
    orderBy: Prisma.PermissionOrderByWithRelationInput | Prisma.PermissionOrderByWithRelationInput[]
    skip: number
    take: number
  }): Promise<Permission[]> {
    return this.databaseService.permission.findMany(params)
  }

  async findActiveById(id: string): Promise<Permission | null> {
    return this.databaseService.permission.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByCode(code: string): Promise<Permission | null> {
    return this.databaseService.permission.findUnique({
      where: {
        code,
      },
    })
  }

  async findByModuleAndAction(module: string, action: string): Promise<Permission | null> {
    return this.databaseService.permission.findUnique({
      where: {
        module_action: {
          module,
          action,
        },
      },
    })
  }

  async create(data: Prisma.PermissionCreateInput): Promise<Permission> {
    return this.databaseService.permission.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.PermissionUpdateInput): Promise<number> {
    const result = await this.databaseService.permission.updateMany({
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

  async softDeleteWithVersion(id: string, version: number): Promise<number> {
    const result = await this.databaseService.permission.updateMany({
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
