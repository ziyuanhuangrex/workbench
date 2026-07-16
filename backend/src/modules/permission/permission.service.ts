import { HttpStatus, Injectable } from '@nestjs/common'
import { Permission, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreatePermissionDto } from './dto/create-permission.dto'
import { ListPermissionsQueryDto } from './dto/list-permissions-query.dto'
import { UpdatePermissionDto } from './dto/update-permission.dto'
import { PermissionRepository } from './permission.repository'

@Injectable()
export class PermissionService {
  constructor(
    private readonly permissionRepository: PermissionRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListPermissionsQueryDto): Promise<PaginatedResponse<Permission>> {
    const where = this.buildListWhere(query)
    const total = await this.permissionRepository.count(where)
    const items = await this.permissionRepository.findMany({
      where,
      orderBy: this.buildOrderBy(query),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<Permission> {
    const permission = await this.permissionRepository.findActiveById(id)

    if (!permission) {
      throw this.notFoundException(id)
    }

    return permission
  }

  async create(dto: CreatePermissionDto): Promise<Permission> {
    const name = dto.name.trim()
    const module = this.normalizeKey(dto.module)
    const action = this.normalizeKey(dto.action)
    const code = this.buildCode(module, action)

    await this.ensurePermissionIsAvailable(code, module, action)

    const permission = await this.permissionRepository.create({
      code,
      name,
      description: this.normalizeOptionalText(dto.description),
      module,
      action,
      scope: dto.scope ?? 'GLOBAL',
      permissionType: dto.permissionType ?? 'API',
      isSystem: false,
      isEnabled: dto.isEnabled ?? true,
      sortOrder: dto.sortOrder ?? 0,
    })

    this.logger.log(
      JSON.stringify({
        permissionId: permission.id,
        code: permission.code,
        module: permission.module,
        action: permission.action,
        scope: permission.scope,
        permissionType: permission.permissionType,
        isSystem: permission.isSystem,
        isEnabled: permission.isEnabled,
        version: permission.version,
      }),
      'Permission',
    )

    return permission
  }

  async update(id: string, dto: UpdatePermissionDto): Promise<Permission> {
    const current = await this.findById(id)
    const data = this.buildUpdateData(current, dto)
    const updatedCount = await this.permissionRepository.updateWithVersion(id, dto.version, data)

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logger.log(
      JSON.stringify({
        permissionId: updated.id,
        code: updated.code,
        module: updated.module,
        action: updated.action,
        scope: updated.scope,
        permissionType: updated.permissionType,
        isSystem: updated.isSystem,
        isEnabled: updated.isEnabled,
        version: updated.version,
      }),
      'Permission',
    )

    return updated
  }

  async delete(id: string, version: number): Promise<void> {
    const current = await this.findById(id)

    if (current.isSystem) {
      this.logDeniedSystemOperation(current, 'delete')
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'System permission cannot be deleted',
        logContext: {
          permissionId: current.id,
          code: current.code,
        },
      })
    }

    const deletedCount = await this.permissionRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(
      JSON.stringify({
        permissionId: current.id,
        code: current.code,
        module: current.module,
        action: current.action,
        scope: current.scope,
        permissionType: current.permissionType,
        isSystem: current.isSystem,
        isEnabled: current.isEnabled,
        version,
      }),
      'Permission',
    )
  }

  private buildListWhere(query: ListPermissionsQueryDto): Prisma.PermissionWhereInput {
    const where: Prisma.PermissionWhereInput = {
      deletedAt: null,
    }
    const trimmedKeyword = query.keyword?.trim()

    if (query.module) {
      where.module = this.normalizeKey(query.module)
    }

    if (query.action) {
      where.action = this.normalizeKey(query.action)
    }

    if (query.scope) {
      where.scope = query.scope
    }

    if (query.permissionType) {
      where.permissionType = query.permissionType
    }

    if (query.isSystem !== undefined) {
      where.isSystem = query.isSystem
    }

    if (query.isEnabled !== undefined) {
      where.isEnabled = query.isEnabled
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
      {
        module: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        action: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private buildOrderBy(query: ListPermissionsQueryDto): Prisma.PermissionOrderByWithRelationInput[] {
    if (query.sortBy === 'module') {
      return [{ module: query.sortOrder }, { sortOrder: 'asc' }, { code: 'asc' }]
    }

    return [{ [query.sortBy]: query.sortOrder }]
  }

  private buildUpdateData(current: Permission, dto: UpdatePermissionDto): Prisma.PermissionUpdateInput {
    if (current.isSystem) {
      if (dto.scope !== undefined && dto.scope !== current.scope) {
        this.logDeniedSystemOperation(current, 'change-scope')
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.CONFLICT,
          message: 'System permission cannot change scope',
          logContext: {
            permissionId: current.id,
            code: current.code,
            requestedScope: dto.scope,
          },
        })
      }

      if (dto.permissionType !== undefined && dto.permissionType !== current.permissionType) {
        this.logDeniedSystemOperation(current, 'change-permissionType')
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.CONFLICT,
          message: 'System permission cannot change permissionType',
          logContext: {
            permissionId: current.id,
            code: current.code,
            requestedPermissionType: dto.permissionType,
          },
        })
      }

      if (dto.isEnabled === false) {
        this.logDeniedSystemOperation(current, 'disable')
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.CONFLICT,
          message: 'System permission cannot be disabled',
          logContext: {
            permissionId: current.id,
            code: current.code,
          },
        })
      }

      return {
        name: dto.name?.trim(),
        description: dto.description === undefined ? undefined : this.normalizeOptionalText(dto.description),
        sortOrder: dto.sortOrder,
        isEnabled: dto.isEnabled,
      }
    }

    return {
      name: dto.name?.trim(),
      description: dto.description === undefined ? undefined : this.normalizeOptionalText(dto.description),
      scope: dto.scope,
      permissionType: dto.permissionType,
      isEnabled: dto.isEnabled,
      sortOrder: dto.sortOrder,
    }
  }

  private async ensurePermissionIsAvailable(code: string, module: string, action: string): Promise<void> {
    const existingByCode = await this.permissionRepository.findByCode(code)

    if (existingByCode) {
      throw this.conflictException(code, module, action)
    }

    const existingByModuleAndAction = await this.permissionRepository.findByModuleAndAction(module, action)

    if (existingByModuleAndAction) {
      throw this.conflictException(code, module, action)
    }
  }

  private normalizeKey(value: string): string {
    return value.trim().toLowerCase()
  }

  private buildCode(module: string, action: string): string {
    return `${module}:${action}`
  }

  private normalizeOptionalText(value?: string): string | null {
    if (value === undefined) {
      return null
    }

    const trimmed = value.trim()

    return trimmed.length > 0 ? trimmed : null
  }

  private conflictException(code: string, module: string, action: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Permission already exists',
      logContext: {
        code,
        module,
        action,
      },
    })
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Permission not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.permissionRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Permission version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private logDeniedSystemOperation(permission: Permission, deniedOperation: string): void {
    this.logger.warn(
      JSON.stringify({
        permissionId: permission.id,
        code: permission.code,
        module: permission.module,
        action: permission.action,
        scope: permission.scope,
        permissionType: permission.permissionType,
        isSystem: permission.isSystem,
        isEnabled: permission.isEnabled,
        version: permission.version,
        deniedOperation,
      }),
      'Permission',
    )
  }
}
