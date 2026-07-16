import { HttpStatus, Injectable } from '@nestjs/common'
import { Prisma, User } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateUserDto } from './dto/create-user.dto'
import { ListUsersQueryDto } from './dto/list-users-query.dto'
import { UpdateUserDepartmentDto } from './dto/update-user-department.dto'
import { UpdateUserStatusDto } from './dto/update-user-status.dto'
import { UpdateUserDto } from './dto/update-user.dto'
import { UserRecord, UserRepository } from './user.repository'

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListUsersQueryDto): Promise<PaginatedResponse<UserRecord>> {
    const where = this.buildListWhere(query)
    const total = await this.userRepository.count(where)
    const items = await this.userRepository.findMany({
      where,
      orderBy: this.buildOrderBy(query),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<UserRecord> {
    const user = await this.userRepository.findActiveRecordById(id)

    if (!user) {
      throw this.notFoundException(id)
    }

    return user
  }

  async create(dto: CreateUserDto): Promise<UserRecord> {
    const username = this.normalizeLowerRequired(dto.username)
    const displayName = dto.displayName.trim()
    const externalId = this.normalizeOptionalText(dto.externalId)
    const email = this.normalizeOptionalLowerText(dto.email)
    const phone = this.normalizeOptionalText(dto.phone)
    const employeeNumber = this.normalizeOptionalText(dto.employeeNumber)

    await this.ensureUniqueFieldsAvailable({
      username,
      externalId,
      email,
      employeeNumber,
    })

    if (dto.departmentId) {
      await this.ensureDepartmentExists(dto.departmentId)
    }

    const user = await this.userRepository.create({
      externalId,
      username,
      displayName,
      email,
      phone,
      employeeNumber,
      department: dto.departmentId
        ? {
            connect: {
              id: dto.departmentId,
            },
          }
        : undefined,
      userType: dto.userType ?? 'INTERNAL',
      status: dto.status ?? 'ACTIVE',
      isSystem: false,
      lastLoginAt: null,
    })

    this.logUser('created', user)

    return user
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserRecord> {
    const current = await this.getActiveUser(id)

    if (current.isSystem && dto.userType !== undefined && dto.userType !== current.userType) {
      this.logDeniedSystemOperation(current, 'change-userType')
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'System user cannot change userType',
        logContext: {
          userId: current.id,
          username: current.username,
          requestedUserType: dto.userType,
        },
      })
    }

    const email = dto.email === undefined ? undefined : this.normalizeOptionalLowerText(dto.email)
    const employeeNumber =
      dto.employeeNumber === undefined ? undefined : this.normalizeOptionalText(dto.employeeNumber)

    if (email !== undefined) {
      await this.ensureEmailIsAvailable(email, current.id)
    }

    if (employeeNumber !== undefined) {
      await this.ensureEmployeeNumberIsAvailable(employeeNumber, current.id)
    }

    const updatedCount = await this.userRepository.updateWithVersion(id, dto.version, {
      displayName: dto.displayName?.trim(),
      email,
      phone: dto.phone === undefined ? undefined : this.normalizeOptionalText(dto.phone),
      employeeNumber,
      userType: current.isSystem ? undefined : dto.userType,
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logUser('updated', updated)

    return updated
  }

  async updateDepartment(id: string, dto: UpdateUserDepartmentDto): Promise<UserRecord> {
    await this.getActiveUser(id)

    if (dto.departmentId) {
      await this.ensureDepartmentExists(dto.departmentId)
    }

    const updatedCount = await this.userRepository.updateDepartmentWithVersion(id, dto.version, dto.departmentId ?? null)

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logUser('department-updated', updated)

    return updated
  }

  async updateStatus(id: string, dto: UpdateUserStatusDto): Promise<UserRecord> {
    const current = await this.getActiveUser(id)

    if (current.isSystem && dto.status !== 'ACTIVE') {
      this.logDeniedSystemOperation(current, 'change-status')
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'System user cannot be disabled',
        logContext: {
          userId: current.id,
          username: current.username,
          requestedStatus: dto.status,
        },
      })
    }

    const updatedCount = await this.userRepository.updateStatusWithVersion(id, dto.version, dto.status)

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logUser('status-updated', updated)

    return updated
  }

  async delete(id: string, version: number): Promise<void> {
    const current = await this.getActiveUser(id)

    if (current.isSystem) {
      this.logDeniedSystemOperation(current, 'delete')
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'System user cannot be deleted',
        logContext: {
          userId: current.id,
          username: current.username,
        },
      })
    }

    const deletedCount = await this.userRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logUser('soft-deleted', current)
  }

  private buildListWhere(query: ListUsersQueryDto): Prisma.UserWhereInput {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
    }
    const trimmedKeyword = query.keyword?.trim()

    if (query.departmentId) {
      where.departmentId = query.departmentId
    }

    if (query.userType) {
      where.userType = query.userType
    }

    if (query.status) {
      where.status = query.status
    }

    if (query.isSystem !== undefined) {
      where.isSystem = query.isSystem
    }

    if (!trimmedKeyword) {
      return where
    }

    where.OR = [
      {
        username: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        displayName: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        email: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        phone: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        employeeNumber: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        externalId: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private buildOrderBy(query: ListUsersQueryDto): Prisma.UserOrderByWithRelationInput[] {
    if (query.sortBy === 'departmentName') {
      return [{ department: { name: query.sortOrder } }, { createdAt: 'desc' }]
    }

    return [{ [query.sortBy]: query.sortOrder }]
  }

  private async getActiveUser(id: string): Promise<User> {
    const user = await this.userRepository.findActiveById(id)

    if (!user) {
      throw this.notFoundException(id)
    }

    return user
  }

  private async ensureUniqueFieldsAvailable(fields: {
    username: string
    externalId: string | null
    email: string | null
    employeeNumber: string | null
  }): Promise<void> {
    const existingUsername = await this.userRepository.findByUsername(fields.username)

    if (existingUsername) {
      throw this.conflictException('username')
    }

    if (fields.externalId) {
      const existingExternalId = await this.userRepository.findByExternalId(fields.externalId)

      if (existingExternalId) {
        throw this.conflictException('externalId')
      }
    }

    if (fields.email) {
      const existingEmail = await this.userRepository.findByEmail(fields.email)

      if (existingEmail) {
        throw this.conflictException('email')
      }
    }

    if (fields.employeeNumber) {
      const existingEmployeeNumber = await this.userRepository.findByEmployeeNumber(fields.employeeNumber)

      if (existingEmployeeNumber) {
        throw this.conflictException('employeeNumber')
      }
    }
  }

  private async ensureEmailIsAvailable(email: string | null, selfId: string): Promise<void> {
    if (!email) {
      return
    }

    const existing = await this.userRepository.findByEmail(email)

    if (existing && existing.id !== selfId) {
      throw this.conflictException('email')
    }
  }

  private async ensureEmployeeNumberIsAvailable(employeeNumber: string | null, selfId: string): Promise<void> {
    if (!employeeNumber) {
      return
    }

    const existing = await this.userRepository.findByEmployeeNumber(employeeNumber)

    if (existing && existing.id !== selfId) {
      throw this.conflictException('employeeNumber')
    }
  }

  private async ensureDepartmentExists(departmentId: string): Promise<void> {
    const department = await this.userRepository.findActiveDepartmentById(departmentId)

    if (!department) {
      throw new BusinessException({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Department not found',
        logContext: {
          departmentId,
        },
      })
    }
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'User not found',
      logContext: {
        id,
      },
    })
  }

  private conflictException(field: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: `User ${field} already exists`,
      logContext: {
        field,
      },
    })
  }

  private async rejectMissingOrVersionConflict(id: string, version: number): Promise<never> {
    const latest = await this.userRepository.findActiveById(id)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'User version conflict',
      logContext: {
        id,
        version,
      },
    })
  }

  private normalizeLowerRequired(value: string): string {
    return value.trim().toLowerCase()
  }

  private normalizeOptionalText(value?: string): string | null {
    if (value === undefined) {
      return null
    }

    const trimmed = value.trim()

    return trimmed.length > 0 ? trimmed : null
  }

  private normalizeOptionalLowerText(value?: string): string | null {
    const normalized = this.normalizeOptionalText(value)

    return normalized ? normalized.toLowerCase() : null
  }

  private logUser(action: string, user: UserRecord | User): void {
    this.logger.log(
      JSON.stringify({
        action,
        userId: user.id,
        username: user.username,
        departmentId: user.departmentId,
        userType: user.userType,
        status: user.status,
        isSystem: user.isSystem,
        version: user.version,
        hasEmail: Boolean(user.email),
        hasExternalId: Boolean(user.externalId),
        hasEmployeeNumber: Boolean(user.employeeNumber),
      }),
      'User',
    )
  }

  private logDeniedSystemOperation(user: User, deniedOperation: string): void {
    this.logger.warn(
      JSON.stringify({
        userId: user.id,
        username: user.username,
        departmentId: user.departmentId,
        userType: user.userType,
        status: user.status,
        isSystem: user.isSystem,
        version: user.version,
        deniedOperation,
      }),
      'User',
    )
  }
}
