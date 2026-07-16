import { Injectable } from '@nestjs/common'
import { Prisma, Role } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class RoleRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.RoleWhereInput): Promise<number> {
    return this.databaseService.role.count({ where })
  }

  async findMany(params: {
    where: Prisma.RoleWhereInput
    orderBy: Prisma.RoleOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<Role[]> {
    return this.databaseService.role.findMany(params)
  }

  async findActiveById(id: string): Promise<Role | null> {
    return this.databaseService.role.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByCode(code: string): Promise<Role | null> {
    return this.databaseService.role.findUnique({
      where: {
        code,
      },
    })
  }

  async create(data: Prisma.RoleCreateInput): Promise<Role> {
    return this.databaseService.role.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.RoleUpdateInput): Promise<number> {
    const result = await this.databaseService.role.updateMany({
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
    const result = await this.databaseService.role.updateMany({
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
