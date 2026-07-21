import { HttpStatus, Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { createHash } from 'crypto'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { DatabaseService } from '../../infrastructure/database/database.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { ListRecentUsagesQueryDto } from './dto/list-recent-usages-query.dto'
import { RecordRecentUsageDto } from './dto/record-recent-usage.dto'
import { RecentUsageRecord, RecentUsageRepository } from './recent-usage.repository'

const MAX_RECENT_USAGE_PER_USER = 50

@Injectable()
export class RecentUsageService {
  constructor(
    private readonly recentUsageRepository: RecentUsageRepository,
    private readonly databaseService: DatabaseService,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListRecentUsagesQueryDto): Promise<PaginatedResponse<RecentUsageRecord>> {
    const where = this.buildListWhere(query)
    const total = await this.recentUsageRepository.count(where)
    const items = await this.recentUsageRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async listForUser(userKey: string, query: ListRecentUsagesQueryDto): Promise<PaginatedResponse<RecentUsageRecord>> {
    return this.list({
      ...query,
      userKey,
    })
  }

  async findById(id: string): Promise<RecentUsageRecord> {
    const recentUsage = await this.recentUsageRepository.findActiveRecordById(id)

    if (!recentUsage) {
      throw this.notFoundException(id)
    }

    return recentUsage
  }

  async recordForUser(userKey: string, dto: RecordRecentUsageDto): Promise<RecentUsageRecord> {
    const normalizedUserKey = userKey.trim()
    return this.record({
      ...dto,
      userKey: normalizedUserKey,
    })
  }

  async record(dto: RecordRecentUsageDto & { userKey: string }): Promise<RecentUsageRecord> {
    const userKey = dto.userKey.trim()
    const userKeyHash = this.hashUserKey(userKey)

    try {
      const result = await this.databaseService.runInTransaction(async (transactionClient) => {
        await this.ensureKnowledgePackageExists(dto.knowledgePackageId, transactionClient)

        const existing = await this.recentUsageRepository.findAnyByUserAndPackage(
          userKey,
          dto.knowledgePackageId,
          transactionClient,
        )

        if (existing?.deletedAt === null) {
          const touched = await this.recentUsageRepository.touch(existing.id, transactionClient)
          await this.pruneUserRecords(userKey, transactionClient)

          return {
            record: touched,
            action: 'touched' as const,
          }
        }

        if (existing?.deletedAt) {
          const restored = await this.recentUsageRepository.restore(existing.id, transactionClient)
          await this.pruneUserRecords(userKey, transactionClient)

          return {
            record: restored,
            action: 'restored' as const,
          }
        }

        const recentUsage = await this.recentUsageRepository.create(
          {
            userKey,
            lastUsedAt: new Date(),
            useCount: 1,
            knowledgePackage: {
              connect: {
                id: dto.knowledgePackageId,
              },
            },
          },
          transactionClient,
        )
        await this.pruneUserRecords(userKey, transactionClient)

        return {
          record: recentUsage,
          action: 'created' as const,
        }
      })

      if (result.action === 'touched') {
        this.logger.log(
          `Recent usage touched: recentUsageId=${result.record.id}, knowledgePackageId=${result.record.knowledgePackageId}, userKeyHash=${userKeyHash}, useCount=${result.record.useCount}`,
          'RecentUsage',
        )

        return result.record
      }

      if (result.action === 'restored') {
        this.logger.log(
          `Recent usage restored: recentUsageId=${result.record.id}, knowledgePackageId=${result.record.knowledgePackageId}, userKeyHash=${userKeyHash}, useCount=${result.record.useCount}`,
          'RecentUsage',
        )

        return result.record
      }

      this.logger.log(
        `Recent usage created: recentUsageId=${result.record.id}, knowledgePackageId=${result.record.knowledgePackageId}, userKeyHash=${userKeyHash}`,
        'RecentUsage',
      )

      return result.record
    } catch (error) {
      if (!this.isUniqueConstraintError(error)) {
        throw error
      }

      const touched = await this.databaseService.runInTransaction(async (transactionClient) => {
        const concurrentRecentUsage = await this.recentUsageRepository.findActiveByUserAndPackage(
          userKey,
          dto.knowledgePackageId,
          transactionClient,
        )

        if (!concurrentRecentUsage) {
          return null
        }

        const touchedRecord = await this.recentUsageRepository.touch(concurrentRecentUsage.id, transactionClient)
        await this.pruneUserRecords(userKey, transactionClient)

        return touchedRecord
      })

      if (touched) {
        this.logger.log(
          `Recent usage touched after unique conflict: recentUsageId=${touched.id}, knowledgePackageId=${touched.knowledgePackageId}, userKeyHash=${userKeyHash}, useCount=${touched.useCount}`,
          'RecentUsage',
        )

        return touched
      }

      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'Recent usage record failed after unique constraint conflict',
        logContext: {
          knowledgePackageId: dto.knowledgePackageId,
        },
      })
    }
  }

  async delete(id: string, version: number): Promise<void> {
    await this.recentUsageRepository.findActiveById(id).then((recentUsage) => {
      if (!recentUsage) {
        throw this.notFoundException(id)
      }
    })

    const deletedCount = await this.recentUsageRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`Recent usage soft deleted: recentUsageId=${id}, version=${version}`, 'RecentUsage')
  }

  async clearByUser(userKey: string): Promise<{ deletedCount: number }> {
    const normalizedUserKey = userKey.trim()
    const deletedCount = await this.recentUsageRepository.softDeleteByUser(normalizedUserKey)

    this.logger.log(
      `Recent usage cleared by user: userKeyHash=${this.hashUserKey(normalizedUserKey)}, deletedCount=${deletedCount}`,
      'RecentUsage',
    )

    return { deletedCount }
  }

  private buildListWhere(query: ListRecentUsagesQueryDto): Prisma.RecentUsageWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.RecentUsageWhereInput = {
      deletedAt: null,
      knowledgePackage: {
        deletedAt: null,
      },
    }

    if (query.userKey) {
      where.userKey = query.userKey.trim()
    }

    if (query.knowledgePackageId) {
      where.knowledgePackageId = query.knowledgePackageId
    }

    if (!trimmedKeyword) {
      return where
    }

    where.OR = [
      {
        knowledgePackage: {
          code: {
            contains: trimmedKeyword,
            mode: 'insensitive',
          },
        },
      },
      {
        knowledgePackage: {
          name: {
            contains: trimmedKeyword,
            mode: 'insensitive',
          },
        },
      },
    ]

    return where
  }

  private async ensureKnowledgePackageExists(
    knowledgePackageId: string,
    transactionClient?: Prisma.TransactionClient,
  ): Promise<void> {
    const knowledgePackage = await this.recentUsageRepository.findActiveKnowledgePackageById(
      knowledgePackageId,
      transactionClient,
    )

    if (!knowledgePackage) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Knowledge package not found',
        logContext: {
          knowledgePackageId,
        },
      })
    }
  }

  private async pruneUserRecords(userKey: string, transactionClient?: Prisma.TransactionClient): Promise<void> {
    const excessIds = await this.recentUsageRepository.findActiveIdsBeyondLimit(
      userKey,
      MAX_RECENT_USAGE_PER_USER,
      transactionClient,
    )
    const deletedCount = await this.recentUsageRepository.softDeleteByIds(excessIds, transactionClient)

    if (deletedCount > 0) {
      this.logger.log(
        `Recent usage pruned: userKeyHash=${this.hashUserKey(userKey)}, deletedCount=${deletedCount}, limit=${MAX_RECENT_USAGE_PER_USER}`,
        'RecentUsage',
      )
    }
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Recent usage not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.recentUsageRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Recent usage version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  }

  private hashUserKey(userKey: string): string {
    return createHash('sha256').update(userKey).digest('hex').slice(0, 12)
  }
}
