import { Injectable } from '@nestjs/common'
import { BusinessStage, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class BusinessStageRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.BusinessStageWhereInput): Promise<number> {
    return this.databaseService.businessStage.count({ where })
  }

  async findMany(params: {
    where: Prisma.BusinessStageWhereInput
    orderBy: Prisma.BusinessStageOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<BusinessStage[]> {
    return this.databaseService.businessStage.findMany(params)
  }

  async findActiveById(id: string): Promise<BusinessStage | null> {
    return this.databaseService.businessStage.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByCode(code: string): Promise<BusinessStage | null> {
    return this.databaseService.businessStage.findUnique({
      where: {
        code,
      },
    })
  }

  async create(data: Prisma.BusinessStageCreateInput): Promise<BusinessStage> {
    return this.databaseService.businessStage.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.BusinessStageUpdateInput): Promise<number> {
    const result = await this.databaseService.businessStage.updateMany({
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
    const result = await this.databaseService.businessStage.updateMany({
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
