import { Injectable } from '@nestjs/common'
import { Favorite, KnowledgePackage, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const favoriteSelect = {
  id: true,
  knowledgePackageId: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  version: true,
  knowledgePackage: {
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      isEnabled: true,
      businessSceneId: true,
      businessStageId: true,
      productId: true,
      materialTypeId: true,
    },
  },
} satisfies Prisma.FavoriteSelect

export type FavoriteRecord = Prisma.FavoriteGetPayload<{
  select: typeof favoriteSelect
}>

@Injectable()
export class FavoriteRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.FavoriteWhereInput): Promise<number> {
    return this.databaseService.favorite.count({ where })
  }

  async findMany(params: {
    where: Prisma.FavoriteWhereInput
    orderBy: Prisma.FavoriteOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<FavoriteRecord[]> {
    return this.databaseService.favorite.findMany({
      ...params,
      select: favoriteSelect,
    })
  }

  async findActiveById(id: string): Promise<Favorite | null> {
    return this.databaseService.favorite.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveRecordById(id: string, userId?: string): Promise<FavoriteRecord | null> {
    return this.databaseService.favorite.findFirst({
      where: {
        id,
        ...(userId ? { userId } : {}),
        deletedAt: null,
      },
      select: favoriteSelect,
    })
  }

  async findActiveKnowledgePackageById(id: string): Promise<KnowledgePackage | null> {
    return this.databaseService.knowledgePackage.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveByUserAndPackage(userId: string, knowledgePackageId: string): Promise<FavoriteRecord | null> {
    return this.databaseService.favorite.findFirst({
      where: {
        userId,
        knowledgePackageId,
        deletedAt: null,
        knowledgePackage: {
          deletedAt: null,
        },
      },
      select: favoriteSelect,
    })
  }

  async findAnyByUserAndPackage(userId: string, knowledgePackageId: string): Promise<FavoriteRecord | null> {
    return this.databaseService.favorite.findFirst({
      where: {
        userId,
        knowledgePackageId,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: favoriteSelect,
    })
  }

  async create(data: Prisma.FavoriteCreateInput): Promise<FavoriteRecord> {
    return this.databaseService.favorite.create({
      data,
      select: favoriteSelect,
    })
  }

  async restore(id: string): Promise<FavoriteRecord> {
    return this.databaseService.favorite.update({
      where: {
        id,
      },
      data: {
        deletedAt: null,
        version: {
          increment: 1,
        },
      },
      select: favoriteSelect,
    })
  }

  async softDeleteWithVersion(id: string, version: number, userId?: string): Promise<number> {
    const result = await this.databaseService.favorite.updateMany({
      where: {
        id,
        ...(userId ? { userId } : {}),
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
