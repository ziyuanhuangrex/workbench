import { Injectable } from '@nestjs/common'
import { FileAsset, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class FileAssetRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.FileAssetWhereInput): Promise<number> {
    return this.databaseService.fileAsset.count({ where })
  }

  async findMany(params: {
    where: Prisma.FileAssetWhereInput
    orderBy: Prisma.FileAssetOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<FileAsset[]> {
    return this.databaseService.fileAsset.findMany(params)
  }

  async findActiveById(id: string): Promise<FileAsset | null> {
    return this.databaseService.fileAsset.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByStorageKey(storageKey: string): Promise<FileAsset | null> {
    return this.databaseService.fileAsset.findUnique({
      where: {
        storageKey,
      },
    })
  }

  async create(data: Prisma.FileAssetCreateInput): Promise<FileAsset> {
    return this.databaseService.fileAsset.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.FileAssetUpdateInput): Promise<number> {
    const result = await this.databaseService.fileAsset.updateMany({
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
    const result = await this.databaseService.fileAsset.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
        packageFiles: {
          none: {
            deletedAt: null,
          },
        },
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

  async countActivePackageFiles(fileAssetId: string): Promise<number> {
    return this.databaseService.packageFile.count({
      where: {
        fileAssetId,
        deletedAt: null,
      },
    })
  }
}
