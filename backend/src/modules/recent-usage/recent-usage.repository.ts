import { Injectable } from '@nestjs/common'
import { KnowledgePackage, Prisma, RecentUsage } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const recentUsageSelect = {
  id: true,
  knowledgePackageId: true,
  lastUsedAt: true,
  useCount: true,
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
} satisfies Prisma.RecentUsageSelect

export type RecentUsageRecord = Prisma.RecentUsageGetPayload<{
  select: typeof recentUsageSelect
}>

@Injectable()
export class RecentUsageRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  private getClient(client?: Prisma.TransactionClient): Prisma.TransactionClient | DatabaseService {
    return client ?? this.databaseService
  }

  async count(where: Prisma.RecentUsageWhereInput): Promise<number> {
    return this.databaseService.recentUsage.count({ where })
  }

  async findMany(params: {
    where: Prisma.RecentUsageWhereInput
    orderBy: Prisma.RecentUsageOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<RecentUsageRecord[]> {
    return this.databaseService.recentUsage.findMany({
      ...params,
      select: recentUsageSelect,
    })
  }

  async findActiveById(id: string): Promise<RecentUsage | null> {
    return this.databaseService.recentUsage.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveRecordById(id: string, userId?: string): Promise<RecentUsageRecord | null> {
    return this.databaseService.recentUsage.findFirst({
      where: {
        id,
        ...(userId ? { userId } : {}),
        deletedAt: null,
        knowledgePackage: {
          deletedAt: null,
        },
      },
      select: recentUsageSelect,
    })
  }

  async findActiveKnowledgePackageById(id: string, client?: Prisma.TransactionClient): Promise<KnowledgePackage | null> {
    return this.getClient(client).knowledgePackage.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveByUserAndPackage(
    userId: string,
    knowledgePackageId: string,
    client?: Prisma.TransactionClient,
  ): Promise<RecentUsageRecord | null> {
    return this.getClient(client).recentUsage.findFirst({
      where: {
        userId,
        knowledgePackageId,
        deletedAt: null,
        knowledgePackage: {
          deletedAt: null,
        },
      },
      select: recentUsageSelect,
    })
  }

  async findAnyByUserAndPackage(
    userId: string,
    knowledgePackageId: string,
    client?: Prisma.TransactionClient,
  ): Promise<RecentUsageRecord | null> {
    return this.getClient(client).recentUsage.findFirst({
      where: {
        userId,
        knowledgePackageId,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: recentUsageSelect,
    })
  }

  async create(data: Prisma.RecentUsageCreateInput, client?: Prisma.TransactionClient): Promise<RecentUsageRecord> {
    return this.getClient(client).recentUsage.create({
      data,
      select: recentUsageSelect,
    })
  }

  async touch(id: string, client?: Prisma.TransactionClient): Promise<RecentUsageRecord> {
    return this.getClient(client).recentUsage.update({
      where: {
        id,
      },
      data: {
        lastUsedAt: new Date(),
        useCount: {
          increment: 1,
        },
        version: {
          increment: 1,
        },
      },
      select: recentUsageSelect,
    })
  }

  async restore(id: string, client?: Prisma.TransactionClient): Promise<RecentUsageRecord> {
    return this.getClient(client).recentUsage.update({
      where: {
        id,
      },
      data: {
        deletedAt: null,
        lastUsedAt: new Date(),
        useCount: 1,
        version: {
          increment: 1,
        },
      },
      select: recentUsageSelect,
    })
  }

  async findActiveIdsBeyondLimit(userId: string, limit: number, client?: Prisma.TransactionClient): Promise<string[]> {
    const items = await this.getClient(client).recentUsage.findMany({
      where: {
        userId,
        deletedAt: null,
        knowledgePackage: {
          deletedAt: null,
        },
      },
      orderBy: {
        lastUsedAt: 'desc',
      },
      skip: limit,
      select: {
        id: true,
      },
    })

    return items.map((item) => item.id)
  }

  async softDeleteByIds(ids: string[], client?: Prisma.TransactionClient): Promise<number> {
    if (ids.length === 0) {
      return 0
    }

    const result = await this.getClient(client).recentUsage.updateMany({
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

  async softDeleteWithVersion(id: string, version: number, userId?: string): Promise<number> {
    const result = await this.databaseService.recentUsage.updateMany({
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

  async softDeleteByUser(userId: string): Promise<number> {
    const result = await this.databaseService.recentUsage.updateMany({
      where: {
        userId,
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
