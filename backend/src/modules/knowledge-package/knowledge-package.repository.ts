import { Injectable } from '@nestjs/common'
import { BusinessScene, BusinessStage, KnowledgePackage, MaterialType, Prisma, Product } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class KnowledgePackageRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.KnowledgePackageWhereInput): Promise<number> {
    return this.databaseService.knowledgePackage.count({ where })
  }

  async findMany(params: {
    where: Prisma.KnowledgePackageWhereInput
    orderBy: Prisma.KnowledgePackageOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<KnowledgePackage[]> {
    return this.databaseService.knowledgePackage.findMany(params)
  }

  async findActiveById(id: string): Promise<KnowledgePackage | null> {
    return this.databaseService.knowledgePackage.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByCode(code: string): Promise<KnowledgePackage | null> {
    return this.databaseService.knowledgePackage.findUnique({
      where: {
        code,
      },
    })
  }

  async findActiveBusinessSceneById(id: string): Promise<BusinessScene | null> {
    return this.databaseService.businessScene.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveBusinessStageById(id: string): Promise<BusinessStage | null> {
    return this.databaseService.businessStage.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveProductById(id: string): Promise<Product | null> {
    return this.databaseService.product.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveMaterialTypeById(id: string): Promise<MaterialType | null> {
    return this.databaseService.materialType.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async create(data: Prisma.KnowledgePackageCreateInput): Promise<KnowledgePackage> {
    return this.databaseService.knowledgePackage.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.KnowledgePackageUpdateInput): Promise<number> {
    const result = await this.databaseService.knowledgePackage.updateMany({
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
    const result = await this.databaseService.knowledgePackage.updateMany({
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
