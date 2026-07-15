import { Injectable } from '@nestjs/common'
import { Prisma, Product } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class ProductRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.ProductWhereInput): Promise<number> {
    return this.databaseService.product.count({ where })
  }

  async findMany(params: {
    where: Prisma.ProductWhereInput
    orderBy: Prisma.ProductOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<Product[]> {
    return this.databaseService.product.findMany(params)
  }

  async findActiveById(id: string): Promise<Product | null> {
    return this.databaseService.product.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByCode(code: string): Promise<Product | null> {
    return this.databaseService.product.findUnique({
      where: {
        code,
      },
    })
  }

  async create(data: Prisma.ProductCreateInput): Promise<Product> {
    return this.databaseService.product.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.ProductUpdateInput): Promise<number> {
    const result = await this.databaseService.product.updateMany({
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
    const result = await this.databaseService.product.updateMany({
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
