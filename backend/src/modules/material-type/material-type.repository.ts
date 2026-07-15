import { Injectable } from '@nestjs/common'
import { MaterialType, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class MaterialTypeRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.MaterialTypeWhereInput): Promise<number> {
    return this.databaseService.materialType.count({ where })
  }

  async findMany(params: {
    where: Prisma.MaterialTypeWhereInput
    orderBy: Prisma.MaterialTypeOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<MaterialType[]> {
    return this.databaseService.materialType.findMany(params)
  }

  async findActiveById(id: string): Promise<MaterialType | null> {
    return this.databaseService.materialType.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByCode(code: string): Promise<MaterialType | null> {
    return this.databaseService.materialType.findUnique({
      where: {
        code,
      },
    })
  }

  async create(data: Prisma.MaterialTypeCreateInput): Promise<MaterialType> {
    return this.databaseService.materialType.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.MaterialTypeUpdateInput): Promise<number> {
    const result = await this.databaseService.materialType.updateMany({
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
    const result = await this.databaseService.materialType.updateMany({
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
