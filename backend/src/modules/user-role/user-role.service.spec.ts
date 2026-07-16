import { HttpStatus } from '@nestjs/common'
import { Prisma, Role, User, UserRole } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { DatabaseService } from '../../infrastructure/database/database.service'
import { UserRoleRecord, UserRoleRepository } from './user-role.repository'
import { UserRoleService } from './user-role.service'

const userId = '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a'
const roleId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const secondRoleId = 'fb284d6a-d4a6-4370-a973-90ba95feb83b'
const userRoleId = 'c0feb827-9963-45d1-8844-169517b7bc2a'
const departmentId = '7a4f8ceb-cb1f-42c6-92c8-a813b29afb8c'

function createUser(overrides: Partial<User> = {}): User {
  const now = new Date('2026-07-16T00:00:00.000Z')

  return {
    id: userId,
    externalId: null,
    username: 'alice',
    displayName: 'Alice',
    email: 'alice@example.com',
    phone: null,
    employeeNumber: null,
    departmentId,
    userType: 'INTERNAL',
    status: 'ACTIVE',
    isSystem: false,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createRole(overrides: Partial<Role> = {}): Role {
  const now = new Date('2026-07-16T00:00:00.000Z')

  return {
    id: roleId,
    code: 'solution-admin',
    name: '解决方案管理员',
    description: null,
    roleType: 'CUSTOM',
    isSystem: false,
    isEnabled: true,
    sortOrder: 0,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createUserRole(overrides: Partial<UserRole> = {}): UserRole {
  const now = new Date('2026-07-16T00:00:00.000Z')

  return {
    id: userRoleId,
    userId,
    roleId,
    assignedBy: 'admin-001',
    note: '默认分配',
    expiresAt: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createUserRoleRecord(overrides: Partial<UserRole> = {}): UserRoleRecord {
  const item = createUserRole(overrides)

  return {
    ...item,
    user: {
      id: item.userId,
      username: 'alice',
      displayName: 'Alice',
      departmentId,
      userType: 'INTERNAL',
      status: 'ACTIVE',
      isSystem: false,
      department: {
        id: departmentId,
        code: 'rd',
        name: '研发部',
      },
    },
    role: {
      id: item.roleId,
      code: item.roleId === secondRoleId ? 'viewer' : 'solution-admin',
      name: item.roleId === secondRoleId ? '查看者' : '解决方案管理员',
      roleType: 'CUSTOM',
      isSystem: false,
      isEnabled: true,
    },
  }
}

function createUniqueConstraintError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'unit-test',
    meta: {
      target: ['userId', 'roleId'],
    },
  })
}

describe('UserRoleService', () => {
  let repository: jest.Mocked<UserRoleRepository>
  let databaseService: { runInTransaction: jest.Mock }
  let logger: { log: jest.Mock; warn: jest.Mock }
  let service: UserRoleService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findActiveRecordById: jest.fn(),
      findUserById: jest.fn(),
      findRoleById: jest.fn(),
      findRolesByIds: jest.fn(),
      findActiveByUserAndRoleIds: jest.fn(),
      findRelationsByUserAndRoleIds: jest.fn(),
      findActiveByUserAndRole: jest.fn(),
      findAnyByUserAndRole: jest.fn(),
      create: jest.fn(),
      restore: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
      softDeleteByIds: jest.fn(),
      findCurrentRolesByUserId: jest.fn(),
      findCurrentUsersByRoleId: jest.fn(),
    } as unknown as jest.Mocked<UserRoleRepository>

    databaseService = {
      runInTransaction: jest.fn(<TResult>(operation: (client: Prisma.TransactionClient) => Promise<TResult>) =>
        operation({} as Prisma.TransactionClient),
      ),
    }
    logger = {
      log: jest.fn(),
      warn: jest.fn(),
    }

    repository.findUserById.mockResolvedValue(createUser())
    repository.findRoleById.mockResolvedValue(createRole())
    repository.findRolesByIds.mockResolvedValue([createRole(), createRole({ id: secondRoleId, code: 'viewer' })])
    repository.findAnyByUserAndRole.mockResolvedValue(null)
    repository.findRelationsByUserAndRoleIds.mockResolvedValue([])

    service = new UserRoleService(repository, databaseService as unknown as DatabaseService, logger as never)
  })

  it('assigns a role to an active user', async () => {
    const record = createUserRoleRecord()
    repository.create.mockResolvedValue(record)

    const result = await service.assign({
      userId,
      roleId,
      assignedBy: ' admin-001 ',
      note: ' 默认分配 ',
    })

    expect(result).toMatchObject({ id: record.id, expired: false })
    expect(repository.create).toHaveBeenCalledWith(
      {
        user: { connect: { id: userId } },
        role: { connect: { id: roleId } },
        assignedBy: 'admin-001',
        note: '默认分配',
        expiresAt: null,
      },
      expect.anything(),
    )
  })

  it('rejects missing, disabled and locked users', async () => {
    repository.findUserById.mockResolvedValueOnce(null)
    await expect(service.assign({ userId, roleId, assignedBy: 'admin-001' })).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'User not found',
    })

    repository.findUserById.mockResolvedValueOnce(createUser({ status: 'DISABLED' }))
    await expect(service.assign({ userId, roleId, assignedBy: 'admin-001' })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'User is disabled',
    })

    repository.findUserById.mockResolvedValueOnce(createUser({ status: 'LOCKED' }))
    await expect(service.assign({ userId, roleId, assignedBy: 'admin-001' })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'User is locked',
    })
  })

  it('rejects missing and disabled roles', async () => {
    repository.findRoleById.mockResolvedValueOnce(null)
    await expect(service.assign({ userId, roleId, assignedBy: 'admin-001' })).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Role not found',
    })

    repository.findRoleById.mockResolvedValueOnce(createRole({ isEnabled: false }))
    await expect(service.assign({ userId, roleId, assignedBy: 'admin-001' })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Role is disabled',
    })
  })

  it('rejects past expiresAt', async () => {
    await expect(
      service.assign({
        userId,
        roleId,
        assignedBy: 'admin-001',
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.BAD_REQUEST,
      message: 'Role assignment expiration must be in the future',
    })
  })

  it('returns active assignment when assigning repeatedly', async () => {
    const existing = createUserRoleRecord()
    repository.findAnyByUserAndRole.mockResolvedValue(existing)

    const result = await service.assign({ userId, roleId, assignedBy: 'admin-001' })

    expect(result).toMatchObject({ id: existing.id, expired: false })
    expect(repository.create).not.toHaveBeenCalled()
  })

  it('restores soft deleted assignment with original id and version increment', async () => {
    const deletedAt = new Date('2026-07-15T00:00:00.000Z')
    const existing = createUserRoleRecord({ deletedAt, version: 3 })
    const restored = createUserRoleRecord({ deletedAt: null, version: 4, note: null })

    repository.findAnyByUserAndRole.mockResolvedValue(existing)
    repository.restore.mockResolvedValue(restored)

    const result = await service.assign({ userId, roleId, assignedBy: 'admin-001', note: '' })

    expect(result).toMatchObject({ id: existing.id, version: 4, expired: false })
    expect(repository.restore).toHaveBeenCalledWith(
      existing.id,
      {
        assignedBy: 'admin-001',
        note: null,
        expiresAt: null,
      },
      expect.anything(),
    )
  })

  it('handles P2002 as idempotent and does not swallow other Prisma errors', async () => {
    const concurrent = createUserRoleRecord()
    repository.create.mockRejectedValueOnce(createUniqueConstraintError())
    repository.findActiveByUserAndRole.mockResolvedValueOnce(concurrent)

    await expect(service.assign({ userId, roleId, assignedBy: 'admin-001' })).resolves.toMatchObject({
      id: concurrent.id,
    })

    repository.create.mockRejectedValueOnce(new Error('db down'))
    await expect(service.assign({ userId, roleId, assignedBy: 'admin-001' })).rejects.toThrow('db down')
  })

  it('returns INTERNAL_ERROR when P2002 cannot find concurrent active relation', async () => {
    repository.create.mockRejectedValue(createUniqueConstraintError())
    repository.findActiveByUserAndRole.mockResolvedValue(null)

    await expect(service.assign({ userId, roleId, assignedBy: 'admin-001' })).rejects.toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR,
    })
  })

  it('lists with filters, pagination, keyword and includeExpired=false by default', async () => {
    const active = createUserRoleRecord()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([active])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      userId,
      roleId,
      departmentId,
      userType: 'INTERNAL',
      userStatus: 'ACTIVE',
      roleType: 'CUSTOM',
      isSystemRole: false,
      keyword: 'alice',
      includeExpired: false,
      sortBy: 'username',
      sortOrder: 'asc',
    })

    expect(result.pagination.total).toBe(1)
    expect(repository.count).toHaveBeenCalledWith(
      expect.objectContaining({
        userId,
        roleId,
      }),
    )
    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { user: { username: 'asc' } },
      }),
    )
  })

  it('includes expired items when includeExpired=true and marks expired details', async () => {
    const expired = createUserRoleRecord({ expiresAt: new Date('2020-01-01T00:00:00.000Z') })
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([expired])
    repository.findActiveRecordById.mockResolvedValue(expired)

    const list = await service.list({
      page: 1,
      pageSize: 20,
      includeExpired: true,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    })
    const detail = await service.findById(userRoleId)

    expect(list.items[0].expired).toBe(true)
    expect(detail.expired).toBe(true)
  })

  it('returns NOT_FOUND when detail does not exist', async () => {
    repository.findActiveRecordById.mockResolvedValue(null)

    await expect(service.findById(userRoleId)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'User role not found',
    })
  })

  it('updates note and expiresAt with optimistic lock', async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString()
    repository.findActiveRecordById
      .mockResolvedValueOnce(createUserRoleRecord())
      .mockResolvedValueOnce(createUserRoleRecord({ note: '新备注', version: 2 }))
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(userRoleId, {
      note: '新备注',
      expiresAt: future,
      version: 1,
    })

    expect(result.version).toBe(2)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(
      userRoleId,
      1,
      expect.objectContaining({ note: '新备注' }),
    )
  })

  it('rejects update version conflict and past expiresAt', async () => {
    repository.findActiveRecordById.mockResolvedValue(createUserRoleRecord())
    repository.updateWithVersion.mockResolvedValue(0)
    repository.findActiveById.mockResolvedValue(createUserRole())

    await expect(service.update(userRoleId, { version: 99 })).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
    })

    await expect(
      service.update(userRoleId, {
        version: 1,
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.BAD_REQUEST,
    })
  })

  it('revokes one assignment with optimistic lock', async () => {
    repository.findActiveRecordById.mockResolvedValue(createUserRoleRecord())
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await service.revoke(userRoleId, 1)

    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(userRoleId, 1)
  })

  it('returns NOT_FOUND or VERSION_CONFLICT when revoke fails', async () => {
    repository.findActiveRecordById.mockResolvedValue(createUserRoleRecord())
    repository.softDeleteWithVersion.mockResolvedValue(0)
    repository.findActiveById.mockResolvedValueOnce(null)

    await expect(service.revoke(userRoleId, 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })

    repository.findActiveById.mockResolvedValueOnce(createUserRole())
    await expect(service.revoke(userRoleId, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
    })
  })

  it('batch assigns with dedupe, existing, restored and created counts in one transaction', async () => {
    const existing = createUserRoleRecord()
    const deleted = createUserRoleRecord({ id: 'eec6d51d-1a47-42cd-893c-a9e61925b5b0', roleId: secondRoleId, deletedAt: new Date() })
    const restored = createUserRoleRecord({ ...deleted, deletedAt: null, version: 2 })
    repository.findRelationsByUserAndRoleIds.mockResolvedValue([existing, deleted])
    repository.restore.mockResolvedValue(restored)

    const result = await service.batchAssign({
      userId,
      roleIds: [roleId, secondRoleId, secondRoleId],
      assignedBy: 'admin-001',
    })

    expect(result.requestedCount).toBe(2)
    expect(result.existingCount).toBe(1)
    expect(result.restoredCount).toBe(1)
    expect(result.createdCount).toBe(0)
    expect(databaseService.runInTransaction).toHaveBeenCalled()
  })

  it('batch assignment fails entirely when a role is missing or disabled', async () => {
    repository.findRolesByIds.mockResolvedValueOnce([createRole()])
    await expect(service.batchAssign({ userId, roleIds: [roleId, secondRoleId], assignedBy: 'admin-001' })).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Role not found',
    })
    expect(repository.create).not.toHaveBeenCalled()

    repository.findRolesByIds.mockResolvedValueOnce([createRole(), createRole({ id: secondRoleId, isEnabled: false })])
    await expect(service.batchAssign({ userId, roleIds: [roleId, secondRoleId], assignedBy: 'admin-001' })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Role is disabled',
    })
  })

  it('batch revoke allows disabled and locked users and ignores unassigned roles', async () => {
    repository.findUserById.mockResolvedValue(createUser({ status: 'DISABLED' }))
    repository.findActiveByUserAndRoleIds.mockResolvedValue([createUserRoleRecord()])
    repository.softDeleteByIds.mockResolvedValue(1)

    const result = await service.batchRevoke({ userId, roleIds: [roleId, secondRoleId, secondRoleId] })

    expect(result).toEqual({
      userId,
      requestedCount: 2,
      revokedCount: 1,
      notAssignedCount: 1,
    })
    expect(repository.softDeleteByIds).toHaveBeenCalledWith([userRoleId], expect.anything())
  })

  it('finds current roles and returns empty roles for disabled or locked users', async () => {
    repository.findCurrentRolesByUserId.mockResolvedValue([createUserRoleRecord()])

    await expect(service.findCurrentRolesByUserId(userId)).resolves.toMatchObject({
      user: { id: userId, status: 'ACTIVE' },
      roles: [expect.objectContaining({ roleId })],
    })

    repository.findUserById.mockResolvedValue(createUser({ status: 'LOCKED' }))
    await expect(service.findCurrentRolesByUserId(userId)).resolves.toEqual({
      user: { id: userId, username: 'alice', status: 'LOCKED' },
      roles: [],
    })
  })

  it('finds current users and returns empty users when role is disabled', async () => {
    repository.findCurrentUsersByRoleId.mockResolvedValue([createUserRoleRecord()])

    await expect(service.findCurrentUsersByRoleId(roleId)).resolves.toMatchObject({
      role: { id: roleId, isEnabled: true },
      users: [expect.objectContaining({ userId })],
    })

    repository.findRoleById.mockResolvedValue(createRole({ isEnabled: false }))
    await expect(service.findCurrentUsersByRoleId(roleId)).resolves.toEqual({
      role: { id: roleId, code: 'solution-admin', name: '解决方案管理员', isEnabled: false },
      users: [],
    })
  })

  it('does not log assignedBy in plain text', async () => {
    const record = createUserRoleRecord({ assignedBy: 'secret-admin' })
    repository.create.mockResolvedValue(record)

    await service.assign({ userId, roleId, assignedBy: 'secret-admin' })

    const serializedLogs = logger.log.mock.calls.map((call) => String(call[0])).join('\n')
    expect(serializedLogs).toContain('assignedByHash')
    expect(serializedLogs).not.toContain('secret-admin')
  })

  it('keeps totalPages at 0 when total is 0', async () => {
    repository.count.mockResolvedValue(0)
    repository.findMany.mockResolvedValue([])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      includeExpired: false,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    })

    expect(result.pagination.totalPages).toBe(0)
  })

  it('keeps unknown Prisma errors as-is in batch create path', async () => {
    repository.findRelationsByUserAndRoleIds.mockResolvedValue([])
    repository.create.mockRejectedValue(new BusinessException({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'boom',
    }))

    await expect(service.batchAssign({ userId, roleIds: [roleId], assignedBy: 'admin-001' })).rejects.toMatchObject({
      message: 'boom',
    })
  })
})
