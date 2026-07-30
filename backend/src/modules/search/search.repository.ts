import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const searchKnowledgePackageSelect = {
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
    orderBy: {
      sortOrder: 'asc',
    },
    select: {
      id: true,
      displayName: true,
      sortOrder: true,
      isRequired: true,
      note: true,
      tags: true,
      fileAsset: {
        select: {
          id: true,
          name: true,
          originalFilename: true,
          extension: true,
          mimeType: true,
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
            orderBy: {
              createdAt: 'desc',
            },
            take: 1,
            select: {
              id: true,
              versionNumber: true,
              originalFilename: true,
              extension: true,
              mimeType: true,
              size: true,
              checksum: true,
              changeLog: true,
              createdAt: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.KnowledgePackageSelect

export type SearchKnowledgePackageRecord = Prisma.KnowledgePackageGetPayload<{
  select: typeof searchKnowledgePackageSelect
}>

@Injectable()
export class SearchRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async countKnowledgePackages(where: Prisma.KnowledgePackageWhereInput): Promise<number> {
    return this.databaseService.knowledgePackage.count({ where })
  }

  async findKnowledgePackages(params: {
    where: Prisma.KnowledgePackageWhereInput
    orderBy: Prisma.KnowledgePackageOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<SearchKnowledgePackageRecord[]> {
    return this.databaseService.knowledgePackage.findMany({
      ...params,
      select: searchKnowledgePackageSelect,
    })
  }
}
