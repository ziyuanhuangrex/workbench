import { HttpStatus, Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { createHash } from 'crypto'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { DatabaseService } from '../../infrastructure/database/database.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { BatchAssignUserRolesDto } from './dto/batch-assign-user-roles.dto'
import { BatchRevokeUserRolesDto } from './dto/batch-revoke-user-roles.dto'
import { CreateUserRoleDto } from './dto/create-user-role.dto'
import { ListUserRolesQueryDto } from './dto/list-user-roles-query.dto'
import { UpdateUserRoleDto } from './dto/update-user-role.dto'
import { UserRoleRecord, UserRoleRepository } from './user-role.repository'

export interface UserRoleView extends UserRoleRecord {
  expired: boolean
}

export interface BatchUserRoleResult {
  userId: string
  requestedCount: number
  existingCount: number
  restoredCount: number
  createdCount: number
  items: UserRoleView[]
}

export interface BatchRevokeUserRoleResult {
  userId: string
  requestedCount: number
  revokedCount: number
  notAssignedCount: number
}

export interface CurrentUserRolesResult {
  user: {
    id: string
    username: string
    status: string
  }
  roles: UserRoleView[]
}

export interface CurrentRoleUsersResult {
  role: {
    id: string
    code: string
    name: string
    isEnabled: boolean
  }
  users: UserRoleView[]
}

type AssignAction = 'created' | 'restored' | 'idempotent'

@Injectable()
export class UserRoleService {
  constructor(
    private readonly userRoleRepository: UserRoleRepository,
    private readonly databaseService: DatabaseService,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListUserRolesQueryDto): Promise<PaginatedResponse<UserRoleView>> {
    const where = this.buildListWhere(query)
    const total = await this.userRoleRepository.count(where)
    const items = await this.userRoleRepository.findMany({
      where,
      orderBy: this.buildOrderBy(query),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(this.withExpired(items), query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<UserRoleView> {
    const userRole = await this.userRoleRepository.findActiveRecordById(id)

    if (!userRole) {
      throw this.notFoundException(id)
    }

    return this.withExpired(userRole)
  }

  async assign(dto: CreateUserRoleDto): Promise<UserRoleView> {
    const assignedBy = dto.assignedBy.trim()
    const note = this.normalizeOptionalText(dto.note)
    const expiresAt = this.parseFutureDate(dto.expiresAt)

    const result = await this.databaseService.runInTransaction((transactionClient) =>
      this.assignInsideTransaction(
        {
          userId: dto.userId,
          roleId: dto.roleId,
          assignedBy,
          note,
          expiresAt,
        },
        transactionClient,
      ),
    )

    this.logAssign(result.item, result.action)

    return this.withExpired(result.item)
  }

  async batchAssign(dto: BatchAssignUserRolesDto): Promise<BatchUserRoleResult> {
    const assignedBy = dto.assignedBy.trim()
    const note = this.normalizeOptionalText(dto.note)
    const expiresAt = this.parseFutureDate(dto.expiresAt)
    const roleIds = [...new Set(dto.roleIds)]

    const result = await this.databaseService.runInTransaction(async (transactionClient) => {
      await this.ensureAssignableUser(dto.userId, transactionClient)
      await this.ensureRolesAreAssignable(roleIds, transactionClient)

      const existingRelations = await this.userRoleRepository.findRelationsByUserAndRoleIds(
        dto.userId,
        roleIds,
        transactionClient,
      )
      const relationByRoleId = new Map(existingRelations.map((relation) => [relation.roleId, relation]))
      const items: UserRoleRecord[] = []
      const counts = {
        existingCount: 0,
        restoredCount: 0,
        createdCount: 0,
      }

      for (const roleId of roleIds) {
        const existing = relationByRoleId.get(roleId)

        if (existing?.deletedAt === null) {
          counts.existingCount += 1
          items.push(existing)
          continue
        }

        if (existing?.deletedAt) {
          const restored = await this.userRoleRepository.restore(
            existing.id,
            {
              assignedBy,
              note,
              expiresAt,
            },
            transactionClient,
          )
          counts.restoredCount += 1
          items.push(restored)
          continue
        }

        const created = await this.userRoleRepository.create(
          {
            user: {
              connect: {
                id: dto.userId,
              },
            },
            role: {
              connect: {
                id: roleId,
              },
            },
            assignedBy,
            note,
            expiresAt,
          },
          transactionClient,
        )
        counts.createdCount += 1
        items.push(created)
      }

      return {
        userId: dto.userId,
        requestedCount: roleIds.length,
        ...counts,
        items,
      }
    })

    this.logger.log(
      JSON.stringify({
        userId: result.userId,
        requestedCount: result.requestedCount,
        existingCount: result.existingCount,
        restoredCount: result.restoredCount,
        createdCount: result.createdCount,
        assignedByHash: this.hashActor(assignedBy),
        expiresAtPresent: expiresAt !== null,
      }),
      'UserRole',
    )

    return {
      ...result,
      items: this.withExpired(result.items),
    }
  }

  async batchRevoke(dto: BatchRevokeUserRolesDto): Promise<BatchRevokeUserRoleResult> {
    const roleIds = [...new Set(dto.roleIds)]

    const result = await this.databaseService.runInTransaction(async (transactionClient) => {
      await this.ensureUserExists(dto.userId, transactionClient)

      const activeRelations = await this.userRoleRepository.findActiveByUserAndRoleIds(
        dto.userId,
        roleIds,
        transactionClient,
      )
      const revokedCount = await this.userRoleRepository.softDeleteByIds(
        activeRelations.map((item) => item.id),
        transactionClient,
      )

      return {
        userId: dto.userId,
        requestedCount: roleIds.length,
        revokedCount,
        notAssignedCount: roleIds.length - activeRelations.length,
      }
    })

    this.logger.log(
      JSON.stringify({
        userId: result.userId,
        requestedCount: result.requestedCount,
        revokedCount: result.revokedCount,
        notAssignedCount: result.notAssignedCount,
      }),
      'UserRole',
    )

    return result
  }

  async findCurrentRolesByUserId(userId: string): Promise<CurrentUserRolesResult> {
    const user = await this.userRoleRepository.findUserById(userId)

    if (!user) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'User not found',
        logContext: {
          userId,
        },
      })
    }

    if (user.status !== 'ACTIVE') {
      return {
        user: {
          id: user.id,
          username: user.username,
          status: user.status,
        },
        roles: [],
      }
    }

    const roles = await this.userRoleRepository.findCurrentRolesByUserId(userId, new Date())

    return {
      user: {
        id: user.id,
        username: user.username,
        status: user.status,
      },
      roles: this.withExpired(roles),
    }
  }

  async findCurrentUsersByRoleId(roleId: string): Promise<CurrentRoleUsersResult> {
    const role = await this.userRoleRepository.findRoleById(roleId)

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
      return {
        role: {
          id: role.id,
          code: role.code,
          name: role.name,
          isEnabled: role.isEnabled,
        },
        users: [],
      }
    }

    const users = await this.userRoleRepository.findCurrentUsersByRoleId(roleId, new Date())

    return {
      role: {
        id: role.id,
        code: role.code,
        name: role.name,
        isEnabled: role.isEnabled,
      },
      users: this.withExpired(users),
    }
  }

  async update(id: string, dto: UpdateUserRoleDto): Promise<UserRoleView> {
    await this.findById(id)

    const expiresAt = dto.expiresAt === undefined ? undefined : this.parseFutureDate(dto.expiresAt ?? undefined)
    const updatedCount = await this.userRoleRepository.updateWithVersion(id, dto.version, {
      note: dto.note === undefined ? undefined : this.normalizeOptionalText(dto.note),
      expiresAt,
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logger.log(
      JSON.stringify({
        userRoleId: updated.id,
        userId: updated.userId,
        roleId: updated.roleId,
        expiresAtPresent: updated.expiresAt !== null,
        version: updated.version,
      }),
      'UserRole',
    )

    return updated
  }

  async revoke(id: string, version: number): Promise<void> {
    await this.findById(id)

    const deletedCount = await this.userRoleRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(
      JSON.stringify({
        userRoleId: id,
        version,
      }),
      'UserRole',
    )
  }

  private async assignInsideTransaction(
    params: {
      userId: string
      roleId: string
      assignedBy: string
      note: string | null
      expiresAt: Date | null
    },
    transactionClient: Prisma.TransactionClient,
  ): Promise<{ item: UserRoleRecord; action: AssignAction }> {
    await this.ensureAssignableUser(params.userId, transactionClient)
    await this.ensureAssignableRole(params.roleId, transactionClient)

    const existing = await this.userRoleRepository.findAnyByUserAndRole(
      params.userId,
      params.roleId,
      transactionClient,
    )

    if (existing?.deletedAt === null) {
      return {
        item: existing,
        action: 'idempotent',
      }
    }

    if (existing?.deletedAt) {
      const restored = await this.userRoleRepository.restore(
        existing.id,
        {
          assignedBy: params.assignedBy,
          note: params.note,
          expiresAt: params.expiresAt,
        },
        transactionClient,
      )

      return {
        item: restored,
        action: 'restored',
      }
    }

    try {
      const created = await this.userRoleRepository.create(
        {
          user: {
            connect: {
              id: params.userId,
            },
          },
          role: {
            connect: {
              id: params.roleId,
            },
          },
          assignedBy: params.assignedBy,
          note: params.note,
          expiresAt: params.expiresAt,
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

      const concurrent = await this.userRoleRepository.findActiveByUserAndRole(
        params.userId,
        params.roleId,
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
        message: 'User role assignment failed after unique constraint conflict',
        logContext: {
          userId: params.userId,
          roleId: params.roleId,
        },
      })
    }
  }

  private buildListWhere(query: ListUserRolesQueryDto): Prisma.UserRoleWhereInput {
    const now = new Date()
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.UserRoleWhereInput = {
      deletedAt: null,
      user: {
        deletedAt: null,
      },
      role: {
        deletedAt: null,
      },
    }

    if (!query.includeExpired) {
      where.OR = [{ expiresAt: null }, { expiresAt: { gt: now } }]
    }

    if (query.userId) {
      where.userId = query.userId
    }

    if (query.roleId) {
      where.roleId = query.roleId
    }

    if (query.departmentId) {
      where.user = {
        ...(where.user as Prisma.UserWhereInput),
        departmentId: query.departmentId,
      }
    }

    if (query.userType) {
      where.user = {
        ...(where.user as Prisma.UserWhereInput),
        userType: query.userType,
      }
    }

    if (query.userStatus) {
      where.user = {
        ...(where.user as Prisma.UserWhereInput),
        status: query.userStatus,
      }
    }

    if (query.roleType) {
      where.role = {
        ...(where.role as Prisma.RoleWhereInput),
        roleType: query.roleType,
      }
    }

    if (query.isSystemRole !== undefined) {
      where.role = {
        ...(where.role as Prisma.RoleWhereInput),
        isSystem: query.isSystemRole,
      }
    }

    if (!trimmedKeyword) {
      return where
    }

    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : []),
      {
        OR: [
          {
            user: {
              username: {
                contains: trimmedKeyword,
                mode: 'insensitive',
              },
            },
          },
          {
            user: {
              displayName: {
                contains: trimmedKeyword,
                mode: 'insensitive',
              },
            },
          },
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
            note: {
              contains: trimmedKeyword,
              mode: 'insensitive',
            },
          },
        ],
      },
    ]

    return where
  }

  private buildOrderBy(query: ListUserRolesQueryDto): Prisma.UserRoleOrderByWithRelationInput {
    if (query.sortBy === 'username') {
      return {
        user: {
          username: query.sortOrder,
        },
      }
    }

    if (query.sortBy === 'displayName') {
      return {
        user: {
          displayName: query.sortOrder,
        },
      }
    }

    if (query.sortBy === 'roleCode') {
      return {
        role: {
          code: query.sortOrder,
        },
      }
    }

    if (query.sortBy === 'roleName') {
      return {
        role: {
          name: query.sortOrder,
        },
      }
    }

    return {
      [query.sortBy]: query.sortOrder,
    }
  }

  private async ensureUserExists(userId: string, transactionClient?: Prisma.TransactionClient): Promise<void> {
    const user = await this.userRoleRepository.findUserById(userId, transactionClient)

    if (!user) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'User not found',
        logContext: {
          userId,
        },
      })
    }
  }

  private async ensureAssignableUser(userId: string, transactionClient?: Prisma.TransactionClient): Promise<void> {
    const user = await this.userRoleRepository.findUserById(userId, transactionClient)

    if (!user) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'User not found',
        logContext: {
          userId,
        },
      })
    }

    if (user.status === 'DISABLED') {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'User is disabled',
        logContext: {
          userId,
        },
      })
    }

    if (user.status === 'LOCKED') {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'User is locked',
        logContext: {
          userId,
        },
      })
    }
  }

  private async ensureAssignableRole(roleId: string, transactionClient?: Prisma.TransactionClient): Promise<void> {
    const role = await this.userRoleRepository.findRoleById(roleId, transactionClient)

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

  private async ensureRolesAreAssignable(roleIds: string[], transactionClient: Prisma.TransactionClient): Promise<void> {
    const roles = await this.userRoleRepository.findRolesByIds(roleIds, transactionClient)
    const roleById = new Map(roles.map((role) => [role.id, role]))

    for (const roleId of roleIds) {
      const role = roleById.get(roleId)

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
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'User role not found',
      logContext: {
        id,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.userRoleRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'User role version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private parseFutureDate(value?: string): Date | null {
    if (value === undefined) {
      return null
    }

    const parsed = new Date(value)

    if (Number.isNaN(parsed.getTime()) || parsed <= new Date()) {
      throw new BusinessException({
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Role assignment expiration must be in the future',
      })
    }

    return parsed
  }

  private normalizeOptionalText(value?: string): string | null {
    if (value === undefined) {
      return null
    }

    const trimmed = value.trim()

    return trimmed.length > 0 ? trimmed : null
  }

  private withExpired(item: UserRoleRecord): UserRoleView
  private withExpired(items: UserRoleRecord[]): UserRoleView[]
  private withExpired(itemOrItems: UserRoleRecord | UserRoleRecord[]): UserRoleView | UserRoleView[] {
    const now = Date.now()
    const convert = (item: UserRoleRecord): UserRoleView => ({
      ...item,
      expired: item.expiresAt !== null && item.expiresAt.getTime() <= now,
    })

    return Array.isArray(itemOrItems) ? itemOrItems.map(convert) : convert(itemOrItems)
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  }

  private hashActor(value: string): string {
    return createHash('sha256').update(value).digest('hex').slice(0, 12)
  }

  private logAssign(item: UserRoleRecord, action: AssignAction): void {
    this.logger.log(
      JSON.stringify({
        userRoleId: item.id,
        userId: item.userId,
        roleId: item.roleId,
        action,
        assignedByHash: this.hashActor(item.assignedBy),
        expiresAtPresent: item.expiresAt !== null,
        version: item.version,
      }),
      'UserRole',
    )
  }
}
