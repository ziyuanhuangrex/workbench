import { Injectable } from '@nestjs/common'
import { FileAsset, FileVersion, Prisma, UploadSession } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

type DatabaseClient = DatabaseService | Prisma.TransactionClient

export interface CompleteUploadResult {
  uploadSession: UploadSession
  fileAsset: FileAsset
  fileVersion: FileVersion
}

export interface FileUploadConflictCandidate {
  fileAssetId: string
  currentFileName: string
  extension: string
  mimeType: string
  size: number
  updatedAt: Date
  versionCount: number
  packageFileCount: number
}

export function buildExistingFileAssetVersionUpdate(params: {
  existingFileAsset: Pick<FileAsset, 'owner' | 'description'>
  owner: string
  description: string | null
}): Prisma.FileAssetUpdateInput {
  return {
    status: 'ACTIVE',
    owner: params.existingFileAsset.owner || params.owner,
    description: params.description ?? params.existingFileAsset.description,
    isEnabled: true,
    version: {
      increment: 1,
    },
  }
}

@Injectable()
export class FileUploadRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async createSession(data: Prisma.UploadSessionCreateInput): Promise<UploadSession> {
    return this.databaseService.uploadSession.create({ data })
  }

  async findSessionById(id: string, client: DatabaseClient = this.databaseService): Promise<UploadSession | null> {
    return client.uploadSession.findUnique({
      where: {
        id,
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

  async findActiveMatchingFileAssets(
    extension: string,
    mimeType: string,
    client: DatabaseClient = this.databaseService,
  ): Promise<FileUploadConflictCandidate[]> {
    const assets = await client.fileAsset.findMany({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        isEnabled: true,
        versions: {
          some: {
            deletedAt: null,
            isCurrent: true,
            extension,
            mimeType,
          },
        },
      },
      include: {
        versions: {
          where: { deletedAt: null, isCurrent: true },
          take: 1,
        },
        _count: {
          select: {
            versions: true,
            packageFiles: {
              where: { deletedAt: null },
            },
          },
        },
      },
    })

    return assets.flatMap((asset) => {
      const current = asset.versions[0]
      if (!current) return []
      return [{
        fileAssetId: asset.id,
        currentFileName: current.originalFilename,
        extension: current.extension,
        mimeType: current.mimeType,
        size: Number(current.size),
        updatedAt: current.updatedAt,
        versionCount: asset._count.versions,
        packageFileCount: asset._count.packageFiles,
      }]
    })
  }

  async markUploading(
    id: string,
    data: {
      actualSize: number
      checksum: string
    },
  ): Promise<UploadSession> {
    return this.databaseService.uploadSession.update({
      where: {
        id,
      },
      data: {
        status: 'UPLOADING',
        actualSize: data.actualSize,
        checksum: data.checksum,
        failureReason: null,
      },
    })
  }

  async markFailed(id: string, reason: string): Promise<void> {
    await this.databaseService.uploadSession.updateMany({
      where: {
        id,
        status: {
          not: 'COMPLETED',
        },
      },
      data: {
        status: 'FAILED',
        failureReason: reason.slice(0, 500),
      },
    })
  }

  async markExpired(id: string, client: DatabaseClient = this.databaseService): Promise<void> {
    await client.uploadSession.updateMany({
      where: {
        id,
        status: {
          in: ['PENDING', 'UPLOADING', 'FAILED'],
        },
      },
      data: {
        status: 'EXPIRED',
        failureReason: 'Upload session expired',
      },
    })
  }

  async findExpiredIncompleteSessions(now: Date, limit: number): Promise<UploadSession[]> {
    return this.databaseService.uploadSession.findMany({
      where: {
        expiresAt: {
          lte: now,
        },
        status: {
          in: ['PENDING', 'UPLOADING', 'FAILED'],
        },
      },
      orderBy: {
        expiresAt: 'asc',
      },
      take: limit,
    })
  }

  async completeSession(id: string, params: {
    name: string
    owner: string
    createdBy: string
  }): Promise<CompleteUploadResult> {
    return this.databaseService.runInTransaction(async (transactionClient) => {
      const session = await this.findSessionById(id, transactionClient)

      if (!session) {
        throw new Error('Upload session not found')
      }

      if (session.status === 'COMPLETED' && session.fileAssetId && session.fileVersionId) {
        return this.findCompletedResult(session, transactionClient)
      }

      const claim = await transactionClient.uploadSession.updateMany({
        where: {
          id,
          status: 'UPLOADING',
          fileAssetId: null,
          fileVersionId: null,
        },
        data: {
          status: 'COMPLETING',
        },
      })

      if (claim.count === 0) {
        const latest = await this.findSessionById(id, transactionClient)

        if (latest?.status === 'COMPLETED' && latest.fileAssetId && latest.fileVersionId) {
          return this.findCompletedResult(latest, transactionClient)
        }

        throw new Error('UPLOAD_SESSION_BUSY')
      }

    const fileAsset = session.targetFileAssetId
        ? await this.updateExistingFileAssetWithNewVersion(session, params, transactionClient)
        : await this.createNewFileAssetWithInitialVersion(session, params, transactionClient)

      const uploadSession = await transactionClient.uploadSession.update({
        where: {
          id,
        },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          fileAssetId: fileAsset.fileAsset.id,
          fileVersionId: fileAsset.fileVersion.id,
          failureReason: null,
        },
      })

      return {
        uploadSession,
        fileAsset: fileAsset.fileAsset,
        fileVersion: fileAsset.fileVersion,
      }
    })
  }

  private async createNewFileAssetWithInitialVersion(
    session: UploadSession,
    params: {
      name: string
      owner: string
      createdBy: string
    },
    transactionClient: Prisma.TransactionClient,
  ): Promise<{ fileAsset: FileAsset; fileVersion: FileVersion }> {
    if (session.duplicateResolution !== 'CREATE_NEW') {
      const conflicts = await this.findActiveMatchingFileAssets(
        session.extension,
        session.mimeType,
        transactionClient,
      )
      if (conflicts.some((candidate) => normalizeFilenameForConflict(candidate.currentFileName) === normalizeFilenameForConflict(session.originalFilename))) {
        throw new Error('DUPLICATE_FILE_ASSET')
      }
    }

    const fileAsset = await transactionClient.fileAsset.create({
        data: {
          name: params.name,
          originalFilename: session.originalFilename,
          extension: session.extension,
          mimeType: session.mimeType,
          size: session.actualSize ?? session.expectedSize,
          storageType: session.storageType,
          storageKey: session.storageKey,
          checksum: session.checksum,
          status: 'ACTIVE',
          owner: params.owner,
          description: session.description,
          isEnabled: true,
        },
      })

    const fileVersion = await transactionClient.fileVersion.create({
        data: {
          fileAsset: {
            connect: {
              id: fileAsset.id,
            },
          },
          versionNumber: 1,
          originalFilename: session.originalFilename,
          extension: session.extension,
          mimeType: session.mimeType,
          size: BigInt(session.actualSize ?? session.expectedSize),
          storageType: session.storageType,
          storageKey: session.storageKey,
          checksum: session.checksum,
          changeLog: 'Initial upload',
          isCurrent: true,
          createdBy: params.createdBy,
        },
      })

    return { fileAsset, fileVersion }
  }

  private async updateExistingFileAssetWithNewVersion(
    session: UploadSession,
    params: {
      name: string
      owner: string
      createdBy: string
    },
    transactionClient: Prisma.TransactionClient,
  ): Promise<{ fileAsset: FileAsset; fileVersion: FileVersion }> {
    if (!session.targetFileAssetId) {
      throw new Error('Target file asset is required')
    }

    const existingFileAsset = await this.findActiveFileAssetById(session.targetFileAssetId, transactionClient)

    if (!existingFileAsset) {
      throw new Error('TARGET_FILE_ASSET_NOT_FOUND')
    }

    const latestVersion = await transactionClient.fileVersion.aggregate({
      where: {
        fileAssetId: existingFileAsset.id,
        deletedAt: null,
      },
      _max: {
        versionNumber: true,
      },
    })
    const nextVersionNumber = (latestVersion._max.versionNumber ?? 0) + 1

    await transactionClient.fileVersion.updateMany({
      where: {
        fileAssetId: existingFileAsset.id,
        deletedAt: null,
        isCurrent: true,
      },
      data: {
        isCurrent: false,
        version: {
          increment: 1,
        },
      },
    })

    const fileVersion = await transactionClient.fileVersion.create({
      data: {
        fileAsset: {
          connect: {
            id: existingFileAsset.id,
          },
        },
        versionNumber: nextVersionNumber,
        originalFilename: session.originalFilename,
        extension: session.extension,
        mimeType: session.mimeType,
        size: BigInt(session.actualSize ?? session.expectedSize),
        storageType: session.storageType,
        storageKey: session.storageKey,
        checksum: session.checksum,
        changeLog: session.changeLog ?? `Upload version ${nextVersionNumber}`,
        isCurrent: true,
        createdBy: params.createdBy,
      },
    })

    const fileAsset = await transactionClient.fileAsset.update({
      where: {
        id: existingFileAsset.id,
      },
      data: buildExistingFileAssetVersionUpdate({
        existingFileAsset,
        owner: params.owner,
        description: session.description,
      }),
    })

    return { fileAsset, fileVersion }
  }

  private async findCompletedResult(
    session: UploadSession,
    transactionClient: Prisma.TransactionClient,
  ): Promise<CompleteUploadResult> {
    if (!session.fileAssetId || !session.fileVersionId) {
      throw new Error('Completed upload session is missing business records')
    }

    const existingFileAsset = await transactionClient.fileAsset.findUniqueOrThrow({
      where: {
        id: session.fileAssetId,
      },
    })
    const existingFileVersion = await transactionClient.fileVersion.findUniqueOrThrow({
      where: {
        id: session.fileVersionId,
      },
    })

    return {
      uploadSession: session,
      fileAsset: existingFileAsset,
      fileVersion: existingFileVersion,
    }
  }
}

function normalizeFilenameForConflict(value: string): string {
  return String(value ?? '').trim().normalize('NFKC').toLocaleLowerCase()
}
