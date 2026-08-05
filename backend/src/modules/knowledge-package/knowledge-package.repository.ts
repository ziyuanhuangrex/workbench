import { Injectable } from '@nestjs/common'
import { BusinessScene, BusinessStage, KnowledgePackage, MaterialType, Prisma, Product } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const knowledgePackageDetailSelect = {
  id: true,
  code: true,
  name: true,
  description: true,
  owner: true,
  status: true,
  sortOrder: true,
  isEnabled: true,
  createdAt: true,
  updatedAt: true,
  version: true,
  businessScene: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  businessStage: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  product: {
    select: {
      id: true,
      code: true,
      name: true,
      category: true,
    },
  },
  materialType: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  packageFiles: {
    where: {
      deletedAt: null,
      fileAsset: {
        deletedAt: null,
      },
    },
    orderBy: [
      {
        sortOrder: 'asc',
      },
      {
        createdAt: 'asc',
      },
    ],
    select: {
      id: true,
      displayName: true,
      sortOrder: true,
      isRequired: true,
      note: true,
      tags: true,
      createdAt: true,
      fileAsset: {
        select: {
          id: true,
          name: true,
          originalFilename: true,
          extension: true,
          mimeType: true,
          size: true,
          status: true,
          isEnabled: true,
          description: true,
          owner: true,
          updatedAt: true,
          versions: {
            where: {
              deletedAt: null,
              isCurrent: true,
            },
            take: 1,
            orderBy: {
              createdAt: 'desc',
            },
            select: {
              id: true,
              versionNumber: true,
              originalFilename: true,
              extension: true,
              mimeType: true,
              size: true,
              checksum: true,
              changeLog: true,
              createdBy: true,
              createdAt: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.KnowledgePackageSelect

export type KnowledgePackageDetailRecord = Prisma.KnowledgePackageGetPayload<{
  select: typeof knowledgePackageDetailSelect
}>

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

  async findActiveDetailById(id: string): Promise<KnowledgePackageDetailRecord | null> {
    return this.databaseService.knowledgePackage.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      select: knowledgePackageDetailSelect,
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

  async updateWithVersion(id: string, version: number, data: Prisma.KnowledgePackageUncheckedUpdateInput): Promise<number> {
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
