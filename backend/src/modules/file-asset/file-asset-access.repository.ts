import { Injectable } from '@nestjs/common'
import { FileAccessLog, FileAsset, FileVersion, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export type FileAssetWithCurrentVersions = FileAsset & {
  versions: FileVersion[]
}

@Injectable()
export class FileAssetAccessRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async findActiveAssetWithCurrentVersions(id: string): Promise<FileAssetWithCurrentVersions | null> {
    return this.databaseService.fileAsset.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      include: {
        versions: {
          where: {
            deletedAt: null,
            isCurrent: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    })
  }

  async createAccessLog(data: Prisma.FileAccessLogCreateInput): Promise<FileAccessLog> {
    return this.databaseService.fileAccessLog.create({ data })
  }
}
