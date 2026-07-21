import { HttpStatus, Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { createHash } from 'crypto'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateFavoriteDto } from './dto/create-favorite.dto'
import { ListFavoritesQueryDto } from './dto/list-favorites-query.dto'
import { FavoriteRecord, FavoriteRepository } from './favorite.repository'

export interface FavoriteStatusResponse {
  isFavorited: boolean
  favorite: FavoriteRecord | null
}

@Injectable()
export class FavoriteService {
  constructor(
    private readonly favoriteRepository: FavoriteRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListFavoritesQueryDto & { userKey?: string }, userId?: string): Promise<PaginatedResponse<FavoriteRecord>> {
    const where = this.buildListWhere(query, userId)
    const total = await this.favoriteRepository.count(where)
    const items = await this.favoriteRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async listForUser(userId: string, query: ListFavoritesQueryDto): Promise<PaginatedResponse<FavoriteRecord>> {
    return this.list(query, userId)
  }

  async findById(id: string, userId?: string): Promise<FavoriteRecord> {
    const favorite = await this.favoriteRepository.findActiveRecordById(id, userId)

    if (!favorite) {
      throw this.notFoundException(id)
    }

    return favorite
  }

  async getStatus(userId: string, knowledgePackageId: string): Promise<FavoriteStatusResponse> {
    const favorite = await this.favoriteRepository.findActiveByUserAndPackage(userId, knowledgePackageId)

    return {
      isFavorited: Boolean(favorite),
      favorite,
    }
  }

  async createForUser(userId: string, dto: CreateFavoriteDto): Promise<FavoriteRecord> {
    return this.create(dto, userId)
  }

  async create(dto: CreateFavoriteDto & { userKey?: string }, authenticatedUserId?: string): Promise<FavoriteRecord> {
    const userId = authenticatedUserId ?? dto.userKey?.trim() ?? ''
    const userIdHash = this.hashUserId(userId)

    await this.ensureKnowledgePackageExists(dto.knowledgePackageId)

    const existing = await this.favoriteRepository.findAnyByUserAndPackage(userId, dto.knowledgePackageId)

    if (existing?.deletedAt === null) {
      this.logger.log(
        `Favorite idempotent hit: favoriteId=${existing.id}, knowledgePackageId=${existing.knowledgePackageId}, userIdHash=${userIdHash}`,
        'Favorite',
      )

      return existing
    }

    if (existing?.deletedAt) {
      const restored = await this.favoriteRepository.restore(existing.id)

      this.logger.log(
        `Favorite restored: favoriteId=${restored.id}, knowledgePackageId=${restored.knowledgePackageId}, userIdHash=${userIdHash}, version=${restored.version}`,
        'Favorite',
      )

      return restored
    }

    try {
      const favorite = await this.favoriteRepository.create({
        userKey: userId,
        ...(authenticatedUserId ? { user: { connect: { id: userId } } } : {}),
        knowledgePackage: {
          connect: {
            id: dto.knowledgePackageId,
          },
        },
      })

      this.logger.log(
        `Favorite created: favoriteId=${favorite.id}, knowledgePackageId=${favorite.knowledgePackageId}, userIdHash=${userIdHash}`,
        'Favorite',
      )

      return favorite
    } catch (error) {
      if (!this.isUniqueConstraintError(error)) {
        throw error
      }

      const concurrentFavorite = await this.favoriteRepository.findActiveByUserAndPackage(userId, dto.knowledgePackageId)

      if (concurrentFavorite) {
        this.logger.log(
          `Favorite idempotent hit after unique conflict: favoriteId=${concurrentFavorite.id}, knowledgePackageId=${concurrentFavorite.knowledgePackageId}, userIdHash=${userIdHash}`,
          'Favorite',
        )

        return concurrentFavorite
      }

      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'Favorite create failed after unique constraint conflict',
        logContext: {
          knowledgePackageId: dto.knowledgePackageId,
        },
      })
    }
  }

  async delete(id: string, version: number, userId?: string): Promise<void> {
    const lookup = userId
      ? this.favoriteRepository.findActiveRecordById(id, userId)
      : this.favoriteRepository.findActiveById(id)
    await lookup.then((favorite) => {
      if (!favorite) {
        throw this.notFoundException(id)
      }
    })

    const deletedCount = userId
      ? await this.favoriteRepository.softDeleteWithVersion(id, version, userId)
      : await this.favoriteRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`Favorite soft deleted: favoriteId=${id}, version=${version}`, 'Favorite')
  }

  private buildListWhere(query: ListFavoritesQueryDto & { userKey?: string }, userId?: string): Prisma.FavoriteWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.FavoriteWhereInput = {
      deletedAt: null,
      knowledgePackage: {
        deletedAt: null,
      },
      ...(userId ? { userId } : query.userKey ? { userKey: query.userKey.trim() } : {}),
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

  private async ensureKnowledgePackageExists(knowledgePackageId: string): Promise<void> {
    const knowledgePackage = await this.favoriteRepository.findActiveKnowledgePackageById(knowledgePackageId)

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

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Favorite not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.favoriteRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Favorite version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  }

  private hashUserId(userId: string): string {
    return createHash('sha256').update(userId).digest('hex').slice(0, 12)
  }
}
