import { HttpStatus, Injectable } from '@nestjs/common'
import { Prisma, Product } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateProductDto } from './dto/create-product.dto'
import { ListProductsQueryDto } from './dto/list-products-query.dto'
import { UpdateProductDto } from './dto/update-product.dto'
import { ProductRepository } from './product.repository'
import { OperationAuditContext } from '../operation-audit/operation-audit.constants'
import { OperationAuditService } from '../operation-audit/operation-audit.service'

@Injectable()
export class ProductService {
  constructor(
    private readonly productRepository: ProductRepository,
    private readonly logger: BackendLoggerService,
    private readonly operationAuditService?: OperationAuditService,
  ) {}

  async list(query: ListProductsQueryDto): Promise<PaginatedResponse<Product>> {
    const where = this.buildListWhere(query)
    const total = await this.productRepository.count(where)
    const items = await this.productRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<Product> {
    const product = await this.productRepository.findActiveById(id)

    if (!product) {
      throw this.notFoundException(id)
    }

    return product
  }

  async create(dto: CreateProductDto, auditContext?: OperationAuditContext): Promise<Product> {
    await this.ensureCodeIsAvailable(dto.code)

    const product = await this.productRepository.create({
      code: dto.code,
      name: dto.name,
      ipsId: dto.ipsId,
      category: this.normalizeCategory(dto.category),
      description: dto.description ?? null,
      owner: dto.owner || null,
      tags: dto.tags ?? [],
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
    })

    this.logger.log(`Product created: ${product.id}`, 'Product')
    if (auditContext) {
      await this.operationAuditService?.recordSuccess({
        context: auditContext,
        action: 'product:create',
        resourceType: 'product',
        resourceId: product.id,
        summary: `创建产品：${product.name}`,
        metadata: { code: product.code, ipsId: product.ipsId, category: product.category },
      })
    }

    return product
  }

  async update(id: string, dto: UpdateProductDto): Promise<Product> {
    await this.findById(id)

    const updatedCount = await this.productRepository.updateWithVersion(id, dto.version, {
      name: dto.name,
      category: dto.category === undefined ? undefined : this.normalizeCategory(dto.category),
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

    const deletedCount = await this.productRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(`Product soft deleted: ${id}`, 'Product')
  }

  private buildListWhere(query: ListProductsQueryDto): Prisma.ProductWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const trimmedCategory = query.category?.trim()
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
    }

    if (trimmedCategory) {
      where.category = trimmedCategory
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
      {
        description: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private async ensureCodeIsAvailable(code: string, currentId?: string): Promise<void> {
    const existing = await this.productRepository.findByCode(code)

    if (!existing || existing.id === currentId) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Product code already exists',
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
      message: 'Product not found',
      logContext: {
        id,
      },
    })
  }

  private normalizeCategory(category: string): string {
    const normalizedCategory = category.trim()

    if (!normalizedCategory) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Product category is required',
      })
    }

    return normalizedCategory
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.productRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Product version conflict',
      logContext: {
        id,
        version,
      },
    })
  }
}
