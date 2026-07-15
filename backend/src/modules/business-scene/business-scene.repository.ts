import { Injectable } from '@nestjs/common'
import { BusinessScene, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class BusinessSceneRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.BusinessSceneWhereInput): Promise<number> {
    return this.databaseService.businessScene.count({ where })
  }

  async findMany(params: {
    where: Prisma.BusinessSceneWhereInput
    orderBy: Prisma.BusinessSceneOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<BusinessScene[]> {
    return this.databaseService.businessScene.findMany(params)
  }

  async findActiveById(id: string): Promise<BusinessScene | null> {
    return this.databaseService.businessScene.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByCode(code: string): Promise<BusinessScene | null> {
    return this.databaseService.businessScene.findUnique({
      where: {
        code,
      },
    })
  }

  async create(data: Prisma.BusinessSceneCreateInput): Promise<BusinessScene> {
    return this.databaseService.businessScene.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.BusinessSceneUpdateInput): Promise<number> {
    const result = await this.databaseService.businessScene.updateMany({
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

  async softDelete(id: string): Promise<number> {
    const result = await this.databaseService.businessScene.updateMany({
      where: {
        id,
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
