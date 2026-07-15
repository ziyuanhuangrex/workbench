import { HttpStatus, Injectable } from '@nestjs/common'
import { BusinessStage, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { BusinessStageRepository } from './business-stage.repository'
import { CreateBusinessStageDto } from './dto/create-business-stage.dto'
import { ListBusinessStagesQueryDto } from './dto/list-business-stages-query.dto'
import { UpdateBusinessStageDto } from './dto/update-business-stage.dto'

@Injectable()
export class BusinessStageService {
  constructor(
    private readonly businessStageRepository: BusinessStageRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListBusinessStagesQueryDto): Promise<PaginatedResponse<BusinessStage>> {
    const where = this.buildListWhere(query.keyword)
    const total = await this.businessStageRepository.count(where)
    const items = await this.businessStageRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<BusinessStage> {
    const businessStage = await this.businessStageRepository.findActiveById(id)

    if (!businessStage) {
      throw this.notFoundException(id)
    }

    return businessStage
  }

  async create(dto: CreateBusinessStageDto): Promise<BusinessStage> {
    await this.ensureCodeIsAvailable(dto.code)

    const businessStage = await this.businessStageRepository.create({
      code: dto.code,
      name: dto.name,
      description: dto.description ?? null,
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
    })

    this.logger.log(`Business stage created: ${businessStage.id}`, 'BusinessStage')

    return businessStage
  }

  async update(id: string, dto: UpdateBusinessStageDto): Promise<BusinessStage> {
    const current = await this.findById(id)

    if (dto.code && dto.code !== current.code) {
      await this.ensureCodeIsAvailable(dto.code, id)
    }

    const updatedCount = await this.businessStageRepository.updateWithVersion(id, dto.version, {
      code: dto.code,
      name: dto.name,
      description: dto.description === undefined ? undefined : dto.description,
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    return this.findById(id)
  }

  async delete(id: string, version: number): Promise<void> {
    await this.findById(id)

    const deletedCount = await this.businessStageRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`Business stage soft deleted: ${id}`, 'BusinessStage')
  }

  private buildListWhere(keyword?: string): Prisma.BusinessStageWhereInput {
    const trimmedKeyword = keyword?.trim()
    const where: Prisma.BusinessStageWhereInput = {
      deletedAt: null,
    }

    if (!trimmedKeyword) {
      return where
    }

    where.OR = [
      {
        code: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        name: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private async ensureCodeIsAvailable(code: string, currentId?: string): Promise<void> {
    const existing = await this.businessStageRepository.findByCode(code)

    if (!existing || existing.id === currentId) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Business stage code already exists',
      logContext: {
        code,
        currentId,
      },
    })
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Business stage not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.businessStageRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Business stage version conflict',
      logContext: {
        id,
        version,
      },
    })
  }
}
