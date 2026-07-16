import { HttpStatus, Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { createHash } from 'crypto'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { DatabaseService } from '../../infrastructure/database/database.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { BatchGrantRolePermissionsDto } from './dto/batch-grant-role-permissions.dto'
import { BatchRevokeRolePermissionsDto } from './dto/batch-revoke-role-permissions.dto'
import { CreateRolePermissionDto } from './dto/create-role-permission.dto'
import { ListRolePermissionsQueryDto } from './dto/list-role-permissions-query.dto'
import { UpdateRolePermissionDto } from './dto/update-role-permission.dto'
import { RolePermissionRecord, RolePermissionRepository } from './role-permission.repository'

export interface BatchRolePermissionResult {
  items: RolePermissionRecord[]
  existingCount: number
  restoredCount: number
  createdCount: number
}

export interface BatchRevokeRolePermissionResult {
  requestedCount: number
  revokedCount: number
  notAssignedCount: number
}

type GrantAction = 'created' | 'restored' | 'idempotent'

@Injectable()
export class RolePermissionService {
  constructor(
    private readonly rolePermissionRepository: RolePermissionRepository,
    private readonly databaseService: DatabaseService,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListRolePermissionsQueryDto): Promise<PaginatedResponse<RolePermissionRecord>> {
    const where = this.buildListWhere(query)
    const total = await this.rolePermissionRepository.count(where)
    const items = await this.rolePermissionRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async listByRole(roleId: string, query: ListRolePermissionsQueryDto): Promise<PaginatedResponse<RolePermissionRecord>> {
    await this.ensureRoleExists(roleId)

    return this.list({
      ...query,
      roleId,
    })
  }

  async listByPermission(
    permissionId: string,
    query: ListRolePermissionsQueryDto,
  ): Promise<PaginatedResponse<RolePermissionRecord>> {
    await this.ensurePermissionExists(permissionId)

    return this.list({
      ...query,
      permissionId,
    })
  }

  async findById(id: string): Promise<RolePermissionRecord> {
    const rolePermission = await this.rolePermissionRepository.findActiveRecordById(id)

    if (!rolePermission) {
      throw this.notFoundException(id)
    }

    return rolePermission
  }

  async grant(dto: CreateRolePermissionDto): Promise<RolePermissionRecord> {
    const grantedBy = dto.grantedBy.trim()
    const note = this.normalizeOptionalText(dto.note)

    const result = await this.databaseService.runInTransaction((transactionClient) =>
      this.grantInsideTransaction(
        {
          roleId: dto.roleId,
          permissionId: dto.permissionId,
          grantedBy,
          note,
        },
        transactionClient,
      ),
    )

    this.logGrant(result.item, result.action)

    return result.item
  }

  async batchGrant(dto: BatchGrantRolePermissionsDto): Promise<BatchRolePermissionResult> {
    const grantedBy = dto.grantedBy.trim()
    const note = this.normalizeOptionalText(dto.note)

    const results = await this.databaseService.runInTransaction(async (transactionClient) => {
      await this.ensureAssignableRole(dto.roleId, transactionClient)

      const items: RolePermissionRecord[] = []
      const counts = {
        existingCount: 0,
        restoredCount: 0,
        createdCount: 0,
      }
      const permissionIds = [...new Set(dto.permissionIds)]

      await this.ensurePermissionsAreAssignable(permissionIds, transactionClient)

      for (const permissionId of permissionIds) {
        const result = await this.grantInsideTransaction(
          {
            roleId: dto.roleId,
            permissionId,
            grantedBy,
            note,
            roleAlreadyChecked: true,
            permissionAlreadyChecked: true,
          },
          transactionClient,
        )

        if (result.action === 'idempotent') {
          counts.existingCount += 1
        }
        if (result.action === 'restored') {
          counts.restoredCount += 1
        }
        if (result.action === 'created') {
          counts.createdCount += 1
        }
        items.push(result.item)
      }

      return {
        items,
        ...counts,
      }
    })

    this.logger.log(
      JSON.stringify({
        roleId: dto.roleId,
        permissionCount: results.items.length,
        existingCount: results.existingCount,
        restoredCount: results.restoredCount,
        createdCount: results.createdCount,
        grantedByHash: this.hashActor(grantedBy),
      }),
      'RolePermission',
    )

    return results
  }

  async update(id: string, dto: UpdateRolePermissionDto): Promise<RolePermissionRecord> {
    await this.findById(id)

    const updatedCount = await this.rolePermissionRepository.updateWithVersion(id, dto.version, {
      note: dto.note === undefined ? undefined : this.normalizeOptionalText(dto.note),
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logger.log(
      JSON.stringify({
        rolePermissionId: updated.id,
        roleId: updated.roleId,
        permissionId: updated.permissionId,
        version: updated.version,
      }),
      'RolePermission',
    )

    return updated
  }

  async revoke(id: string, version: number): Promise<void> {
    await this.findById(id)

    const deletedCount = await this.rolePermissionRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(
      JSON.stringify({
        rolePermissionId: id,
        version,
      }),
      'RolePermission',
    )
  }

  async batchRevoke(dto: BatchRevokeRolePermissionsDto): Promise<BatchRevokeRolePermissionResult> {
    const result = await this.databaseService.runInTransaction(async (transactionClient) => {
      await this.ensureRoleExists(dto.roleId, transactionClient)

      const permissionIds = [...new Set(dto.permissionIds)]
      const activeRelations = await this.rolePermissionRepository.findActiveByRoleAndPermissionIds(
        dto.roleId,
        permissionIds,
        transactionClient,
      )
      const revokedCount = await this.rolePermissionRepository.softDeleteByIds(
        activeRelations.map((item) => item.id),
        transactionClient,
      )

      return {
        requestedCount: permissionIds.length,
        revokedCount,
        notAssignedCount: permissionIds.length - activeRelations.length,
      }
    })

    this.logger.log(
      JSON.stringify({
        roleId: dto.roleId,
        requestedCount: result.requestedCount,
        revokedCount: result.revokedCount,
        notAssignedCount: result.notAssignedCount,
      }),
      'RolePermission',
    )

    return result
  }

  private async grantInsideTransaction(
    params: {
      roleId: string
      permissionId: string
      grantedBy: string
      note: string | null
      roleAlreadyChecked?: boolean
      permissionAlreadyChecked?: boolean
    },
    transactionClient: Prisma.TransactionClient,
  ): Promise<{ item: RolePermissionRecord; action: GrantAction }> {
    if (!params.roleAlreadyChecked) {
      await this.ensureAssignableRole(params.roleId, transactionClient)
    }
    if (!params.permissionAlreadyChecked) {
      await this.ensureAssignablePermission(params.permissionId, transactionClient)
    }

    const existing = await this.rolePermissionRepository.findAnyByRoleAndPermission(
      params.roleId,
      params.permissionId,
      transactionClient,
    )

    if (existing?.deletedAt === null) {
      return {
        item: existing,
        action: 'idempotent',
      }
    }

    if (existing?.deletedAt) {
      const restored = await this.rolePermissionRepository.restore(
        existing.id,
        {
          grantedBy: params.grantedBy,
          note: params.note,
        },
        transactionClient,
      )

      return {
        item: restored,
        action: 'restored',
      }
    }

    try {
      const created = await this.rolePermissionRepository.create(
        {
          role: {
            connect: {
              id: params.roleId,
            },
          },
          permission: {
            connect: {
              id: params.permissionId,
            },
          },
          grantedBy: params.grantedBy,
          note: params.note,
        },
        transactionClient,
      )

      return {
        item: created,
        action: 'created',
      }
    } catch (error) {
      if (!this.isUniqueConstraintError(error)) {
        throw error
      }

      const concurrent = await this.rolePermissionRepository.findActiveByRoleAndPermission(
        params.roleId,
        params.permissionId,
        transactionClient,
      )

      if (concurrent) {
        return {
          item: concurrent,
          action: 'idempotent',
        }
      }

      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'Role permission grant failed after unique constraint conflict',
        logContext: {
          roleId: params.roleId,
          permissionId: params.permissionId,
        },
      })
    }
  }

  private buildListWhere(query: ListRolePermissionsQueryDto): Prisma.RolePermissionWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.RolePermissionWhereInput = {
      deletedAt: null,
      role: {
        deletedAt: null,
      },
      permission: {
        deletedAt: null,
      },
    }

    if (query.roleId) {
      where.roleId = query.roleId
    }

    if (query.permissionId) {
      where.permissionId = query.permissionId
    }

    if (!trimmedKeyword) {
      return where
    }

    where.OR = [
      {
        role: {
          code: {
            contains: trimmedKeyword,
            mode: 'insensitive',
          },
        },
      },
      {
        role: {
          name: {
            contains: trimmedKeyword,
            mode: 'insensitive',
          },
        },
      },
      {
        permission: {
          code: {
            contains: trimmedKeyword,
            mode: 'insensitive',
          },
        },
      },
      {
        permission: {
          name: {
            contains: trimmedKeyword,
            mode: 'insensitive',
          },
        },
      },
      {
        note: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private async ensureRoleExists(roleId: string, transactionClient?: Prisma.TransactionClient): Promise<void> {
    const role = await this.rolePermissionRepository.findRoleById(roleId, transactionClient)

    if (!role) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Role not found',
        logContext: {
          roleId,
        },
      })
    }
  }

  private async ensureAssignableRole(roleId: string, transactionClient?: Prisma.TransactionClient): Promise<void> {
    const role = await this.rolePermissionRepository.findRoleById(roleId, transactionClient)

    if (!role) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Role not found',
        logContext: {
          roleId,
        },
      })
    }

    if (!role.isEnabled) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'Role is disabled',
        logContext: {
          roleId,
        },
      })
    }
  }

  private async ensurePermissionExists(
    permissionId: string,
    transactionClient?: Prisma.TransactionClient,
  ): Promise<void> {
    const permission = await this.rolePermissionRepository.findPermissionById(permissionId, transactionClient)

    if (!permission) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Permission not found',
        logContext: {
          permissionId,
        },
      })
    }
  }

  private async ensureAssignablePermission(
    permissionId: string,
    transactionClient?: Prisma.TransactionClient,
  ): Promise<void> {
    const permission = await this.rolePermissionRepository.findPermissionById(permissionId, transactionClient)

    if (!permission) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Permission not found',
        logContext: {
          permissionId,
        },
      })
    }

    if (!permission.isEnabled) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'Permission is disabled',
        logContext: {
          permissionId,
        },
      })
    }
  }

  private async ensurePermissionsAreAssignable(
    permissionIds: string[],
    transactionClient: Prisma.TransactionClient,
  ): Promise<void> {
    const permissions = await this.rolePermissionRepository.findPermissionsByIds(permissionIds, transactionClient)
    const permissionById = new Map(permissions.map((permission) => [permission.id, permission]))

    for (const permissionId of permissionIds) {
      const permission = permissionById.get(permissionId)

      if (!permission) {
        throw new BusinessException({
          statusCode: HttpStatus.NOT_FOUND,
          code: ERROR_CODES.NOT_FOUND,
          message: 'Permission not found',
          logContext: {
            permissionId,
          },
        })
      }

      if (!permission.isEnabled) {
        throw new BusinessException({
          statusCode: HttpStatus.CONFLICT,
          code: ERROR_CODES.CONFLICT,
          message: 'Permission is disabled',
          logContext: {
            permissionId,
          },
        })
      }
    }
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Role permission not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.rolePermissionRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Role permission version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private normalizeOptionalText(value?: string): string | null {
    if (value === undefined) {
      return null
    }

    const trimmed = value.trim()

    return trimmed.length > 0 ? trimmed : null
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  }

  private hashActor(value: string): string {
    return createHash('sha256').update(value).digest('hex').slice(0, 12)
  }

  private logGrant(item: RolePermissionRecord, action: GrantAction): void {
    this.logger.log(
      JSON.stringify({
        rolePermissionId: item.id,
        roleId: item.roleId,
        permissionId: item.permissionId,
        action,
        grantedByHash: this.hashActor(item.grantedBy),
        version: item.version,
      }),
      'RolePermission',
    )
  }
}
