import { Injectable } from '@nestjs/common'
import { FileAsset, KnowledgePackage, PackageFile, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class PackageFileRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.PackageFileWhereInput): Promise<number> {
    return this.databaseService.packageFile.count({ where })
  }

  async findMany(params: {
    where: Prisma.PackageFileWhereInput
    orderBy: Prisma.PackageFileOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<PackageFile[]> {
    return this.databaseService.packageFile.findMany(params)
  }

  async findActiveById(id: string): Promise<PackageFile | null> {
    return this.databaseService.packageFile.findFirst({
      where: {
        id,
        deletedAt: null,
      },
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

  async findActiveFileAssetById(id: string): Promise<FileAsset | null> {
    return this.databaseService.fileAsset.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveByPackageAndFile(knowledgePackageId: string, fileAssetId: string): Promise<PackageFile | null> {
    return this.databaseService.packageFile.findFirst({
      where: {
        knowledgePackageId,
        fileAssetId,
        deletedAt: null,
      },
    })
  }

  async create(data: Prisma.PackageFileCreateInput): Promise<PackageFile> {
    return this.databaseService.packageFile.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.PackageFileUpdateInput): Promise<number> {
    const result = await this.databaseService.packageFile.updateMany({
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
    const result = await this.databaseService.packageFile.updateMany({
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
