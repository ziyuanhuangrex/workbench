import { HttpStatus, Injectable } from '@nestjs/common'
import { BusinessScene, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { BusinessSceneRepository } from './business-scene.repository'
import { CreateBusinessSceneDto } from './dto/create-business-scene.dto'
import { ListBusinessScenesQueryDto } from './dto/list-business-scenes-query.dto'
import { UpdateBusinessSceneDto } from './dto/update-business-scene.dto'

@Injectable()
export class BusinessSceneService {
  constructor(
    private readonly businessSceneRepository: BusinessSceneRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListBusinessScenesQueryDto): Promise<PaginatedResponse<BusinessScene>> {
    const where: Prisma.BusinessSceneWhereInput = {
      deletedAt: null,
    }
    const total = await this.businessSceneRepository.count(where)
    const items = await this.businessSceneRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<BusinessScene> {
    const businessScene = await this.businessSceneRepository.findActiveById(id)

    if (!businessScene) {
      throw this.notFoundException(id)
    }

    return businessScene
  }

  async create(dto: CreateBusinessSceneDto): Promise<BusinessScene> {
    await this.ensureCodeIsAvailable(dto.code)

    const businessScene = await this.businessSceneRepository.create({
      code: dto.code,
      name: dto.name,
      description: dto.description ?? null,
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
    })

    this.logger.log(`Business scene created: ${businessScene.id}`, 'BusinessScene')

    return businessScene
  }

  async update(id: string, dto: UpdateBusinessSceneDto): Promise<BusinessScene> {
    const current = await this.findById(id)

    if (dto.code && dto.code !== current.code) {
      await this.ensureCodeIsAvailable(dto.code, id)
    }

    const updatedCount = await this.businessSceneRepository.updateWithVersion(id, dto.version, {
      code: dto.code,
      name: dto.name,
      description: dto.description === undefined ? undefined : dto.description,
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
    })

    if (updatedCount === 0) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.VERSION_CONFLICT,
        message: 'Business scene version conflict',
        logContext: {
          id,
          version: dto.version,
        },
      })
    }

    return this.findById(id)
  }

  async delete(id: string): Promise<void> {
    await this.findById(id)

    const deletedCount = await this.businessSceneRepository.softDelete(id)

    if (deletedCount === 0) {
      throw this.notFoundException(id)
    }

    this.logger.log(`Business scene soft deleted: ${id}`, 'BusinessScene')
  }

  private async ensureCodeIsAvailable(code: string, currentId?: string): Promise<void> {
    const existing = await this.businessSceneRepository.findByCode(code)

    if (!existing || existing.id === currentId) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Business scene code already exists',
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
      message: 'Business scene not found',
      logContext: {
        id,
      },
    })
  }
}
