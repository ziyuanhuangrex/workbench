import { Injectable } from '@nestjs/common'
import { FileAsset, FileVersion, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

type DatabaseClient = DatabaseService | Prisma.TransactionClient

@Injectable()
export class FileVersionRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.FileVersionWhereInput): Promise<number> {
    return this.databaseService.fileVersion.count({ where })
  }

  async findMany(params: {
    where: Prisma.FileVersionWhereInput
    orderBy: Prisma.FileVersionOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<FileVersion[]> {
    return this.databaseService.fileVersion.findMany(params)
  }

  async findActiveById(id: string, client: DatabaseClient = this.databaseService): Promise<FileVersion | null> {
    return client.fileVersion.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveFileAssetById(id: string, client: DatabaseClient = this.databaseService): Promise<FileAsset | null> {
    return client.fileAsset.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveByAssetAndVersionNumber(
    fileAssetId: string,
    versionNumber: number,
    client: DatabaseClient = this.databaseService,
  ): Promise<FileVersion | null> {
    return client.fileVersion.findFirst({
      where: {
        fileAssetId,
        versionNumber,
        deletedAt: null,
      },
    })
  }

  async findByStorageKey(storageKey: string, client: DatabaseClient = this.databaseService): Promise<FileVersion | null> {
    return client.fileVersion.findUnique({
      where: {
        storageKey,
      },
    })
  }

  async create(data: Prisma.FileVersionCreateInput, client: DatabaseClient = this.databaseService): Promise<FileVersion> {
    return client.fileVersion.create({ data })
  }

  async updateWithVersion(
    id: string,
    version: number,
    data: Prisma.FileVersionUpdateInput,
    client: DatabaseClient = this.databaseService,
  ): Promise<number> {
    const result = await client.fileVersion.updateMany({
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

  async softDeleteWithVersion(
    id: string,
    version: number,
    client: DatabaseClient = this.databaseService,
  ): Promise<number> {
    const result = await client.fileVersion.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        isCurrent: false,
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async clearCurrentByFileAssetId(fileAssetId: string, client: DatabaseClient = this.databaseService): Promise<number> {
    const result = await client.fileVersion.updateMany({
      where: {
        fileAssetId,
        isCurrent: true,
        deletedAt: null,
      },
      data: {
        isCurrent: false,
      },
    })

    return result.count
  }

  async setCurrentWithVersion(
    id: string,
    version: number,
    client: DatabaseClient = this.databaseService,
  ): Promise<number> {
    const result = await client.fileVersion.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        isCurrent: true,
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }
}
