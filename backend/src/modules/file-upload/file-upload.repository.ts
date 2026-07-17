import { Injectable } from '@nestjs/common'
import { FileAsset, FileVersion, Prisma, UploadSession } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

type DatabaseClient = DatabaseService | Prisma.TransactionClient

export interface CompleteUploadResult {
  uploadSession: UploadSession
  fileAsset: FileAsset
  fileVersion: FileVersion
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

      const uploadSession = await transactionClient.uploadSession.update({
        where: {
          id,
        },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          fileAssetId: fileAsset.id,
          fileVersionId: fileVersion.id,
          failureReason: null,
        },
      })

      return {
        uploadSession,
        fileAsset,
        fileVersion,
      }
    })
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
