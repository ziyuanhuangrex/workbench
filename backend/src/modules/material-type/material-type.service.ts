import { HttpStatus, Injectable } from '@nestjs/common'
import { MaterialType, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateMaterialTypeDto } from './dto/create-material-type.dto'
import { ListMaterialTypesQueryDto } from './dto/list-material-types-query.dto'
import { UpdateMaterialTypeDto } from './dto/update-material-type.dto'
import { MaterialTypeRepository } from './material-type.repository'

@Injectable()
export class MaterialTypeService {
  constructor(
    private readonly materialTypeRepository: MaterialTypeRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListMaterialTypesQueryDto): Promise<PaginatedResponse<MaterialType>> {
    const where = this.buildListWhere(query.keyword)
    const total = await this.materialTypeRepository.count(where)
    const items = await this.materialTypeRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<MaterialType> {
    const materialType = await this.materialTypeRepository.findActiveById(id)

    if (!materialType) {
      throw this.notFoundException(id)
    }

    return materialType
  }

  async create(dto: CreateMaterialTypeDto): Promise<MaterialType> {
    await this.ensureCodeIsAvailable(dto.code)

    const materialType = await this.materialTypeRepository.create({
      code: dto.code,
      name: dto.name,
      description: dto.description ?? null,
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
    })

    this.logger.log(`Material type created: ${materialType.id}`, 'MaterialType')

    return materialType
  }

  async update(id: string, dto: UpdateMaterialTypeDto): Promise<MaterialType> {
    const current = await this.findById(id)

    if (dto.code && dto.code !== current.code) {
      await this.ensureCodeIsAvailable(dto.code, id)
    }

    const updatedCount = await this.materialTypeRepository.updateWithVersion(id, dto.version, {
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

    const deletedCount = await this.materialTypeRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`Material type soft deleted: ${id}`, 'MaterialType')
  }

  private buildListWhere(keyword?: string): Prisma.MaterialTypeWhereInput {
    const trimmedKeyword = keyword?.trim()
    const where: Prisma.MaterialTypeWhereInput = {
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
    const existing = await this.materialTypeRepository.findByCode(code)

    if (!existing || existing.id === currentId) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Material type code already exists',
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
      message: 'Material type not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.materialTypeRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Material type version conflict',
      logContext: {
        id,
        version,
      },
    })
  }
}
