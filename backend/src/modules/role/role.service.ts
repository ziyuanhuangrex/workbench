import { HttpStatus, Injectable } from '@nestjs/common'
import { Prisma, Role } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateRoleDto, MutableRoleType } from './dto/create-role.dto'
import { ListRolesQueryDto } from './dto/list-roles-query.dto'
import { UpdateRoleDto } from './dto/update-role.dto'
import { RoleRepository } from './role.repository'

@Injectable()
export class RoleService {
  constructor(
    private readonly roleRepository: RoleRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListRolesQueryDto): Promise<PaginatedResponse<Role>> {
    const where = this.buildListWhere(query)
    const total = await this.roleRepository.count(where)
    const items = await this.roleRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<Role> {
    const role = await this.roleRepository.findActiveById(id)

    if (!role) {
      throw this.notFoundException(id)
    }

    return role
  }

  async create(dto: CreateRoleDto): Promise<Role> {
    const code = this.normalizeCode(dto.code)
    const name = dto.name.trim()
    const roleType = dto.roleType ?? 'CUSTOM'

    this.ensureMutableRoleType(roleType)
    await this.ensureCodeIsAvailable(code)

    const role = await this.roleRepository.create({
      code,
      name,
      description: this.normalizeOptionalText(dto.description),
      roleType,
      isSystem: false,
      isEnabled: dto.isEnabled ?? true,
      sortOrder: dto.sortOrder ?? 0,
    })

    this.logger.log(
      JSON.stringify({
        roleId: role.id,
        code: role.code,
        roleType: role.roleType,
        isSystem: role.isSystem,
        isEnabled: role.isEnabled,
        version: role.version,
      }),
      'Role',
    )

    return role
  }

  async update(id: string, dto: UpdateRoleDto): Promise<Role> {
    const current = await this.findById(id)
    const data = this.buildUpdateData(current, dto)

    const updatedCount = await this.roleRepository.updateWithVersion(id, dto.version, data)

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logger.log(
      JSON.stringify({
        roleId: updated.id,
        code: updated.code,
        roleType: updated.roleType,
        isSystem: updated.isSystem,
        isEnabled: updated.isEnabled,
        version: updated.version,
      }),
      'Role',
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
        message: 'System role cannot be deleted',
        logContext: {
          roleId: current.id,
          code: current.code,
        },
      })
    }

    const deletedCount = await this.roleRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(
      JSON.stringify({
        roleId: current.id,
        code: current.code,
        roleType: current.roleType,
        isSystem: current.isSystem,
        isEnabled: current.isEnabled,
        version,
      }),
      'Role',
    )
  }

  private buildListWhere(query: ListRolesQueryDto): Prisma.RoleWhereInput {
    const where: Prisma.RoleWhereInput = {
      deletedAt: null,
    }
    const trimmedKeyword = query.keyword?.trim()

    if (query.roleType) {
      where.roleType = query.roleType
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
    ]

    return where
  }

  private buildUpdateData(current: Role, dto: UpdateRoleDto): Prisma.RoleUpdateInput {
    if (current.isSystem) {
      if (dto.roleType !== undefined && dto.roleType !== current.roleType) {
        this.logDeniedSystemOperation(current, 'change-roleType')
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.CONFLICT,
          message: 'System role cannot change roleType',
          logContext: {
            roleId: current.id,
            code: current.code,
            requestedRoleType: dto.roleType,
          },
        })
      }

      if (dto.isEnabled === false) {
        this.logDeniedSystemOperation(current, 'disable')
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.CONFLICT,
          message: 'System role cannot be disabled',
          logContext: {
            roleId: current.id,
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

    if (dto.roleType !== undefined) {
      this.ensureMutableRoleType(dto.roleType)
    }

    return {
      name: dto.name?.trim(),
      description: dto.description === undefined ? undefined : this.normalizeOptionalText(dto.description),
      roleType: dto.roleType,
      isEnabled: dto.isEnabled,
      sortOrder: dto.sortOrder,
    }
  }

  private normalizeCode(code: string): string {
    return code.trim().toLowerCase()
  }

  private normalizeOptionalText(value?: string): string | null {
    if (value === undefined) {
      return null
    }

    const trimmed = value.trim()

    return trimmed.length > 0 ? trimmed : null
  }

  private ensureMutableRoleType(roleType: string): asserts roleType is MutableRoleType {
    if (roleType === 'BUSINESS' || roleType === 'CUSTOM') {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.BAD_REQUEST,
      message: 'System role cannot be created by public API',
      logContext: {
        roleType,
      },
    })
  }

  private async ensureCodeIsAvailable(code: string): Promise<void> {
    const existing = await this.roleRepository.findByCode(code)

    if (!existing) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Role code already exists',
      logContext: {
        code,
      },
    })
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Role not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.roleRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Role version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private logDeniedSystemOperation(role: Role, deniedOperation: string): void {
    this.logger.warn(
      JSON.stringify({
        roleId: role.id,
        code: role.code,
        roleType: role.roleType,
        isSystem: role.isSystem,
        isEnabled: role.isEnabled,
        version: role.version,
        deniedOperation,
      }),
      'Role',
    )
  }
}
