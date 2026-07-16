import { HttpStatus } from '@nestjs/common'
import { Department, User } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { UserRecord, UserRepository } from './user.repository'
import { UserService } from './user.service'

const userId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const departmentId = '30e75d33-6247-4cb6-8f8a-39df019ac435'

function createDepartment(overrides: Partial<Department> = {}): Department {
  const now = new Date('2026-07-16T00:00:00.000Z')

  return {
    id: departmentId,
    code: 'solution',
    name: '解决方案组',
    description: null,
    parentId: null,
    path: departmentId,
    level: 1,
    sortOrder: 0,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createUser(overrides: Partial<User> = {}): User {
  const now = new Date('2026-07-16T00:00:00.000Z')

  return {
    id: userId,
    externalId: 'sso-001',
    username: 'alice',
    displayName: 'Alice',
    email: 'alice@example.com',
    phone: '+86 13800000000',
    employeeNumber: 'E001',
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

function createUserRecord(overrides: Partial<User> = {}): UserRecord {
  const user = createUser(overrides)

  return {
    ...user,
    department: user.departmentId
      ? {
          id: departmentId,
          code: 'solution',
          name: '解决方案组',
          parentId: null,
          path: departmentId,
          level: 1,
          isEnabled: true,
        }
      : null,
  }
}

describe('UserService', () => {
  let repository: jest.Mocked<UserRepository>
  let logger: { log: jest.Mock; warn: jest.Mock }
  let service: UserService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findActiveRecordById: jest.fn(),
      findByUsername: jest.fn(),
      findByExternalId: jest.fn(),
      findByEmail: jest.fn(),
      findByEmployeeNumber: jest.fn(),
      findActiveDepartmentById: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      updateDepartmentWithVersion: jest.fn(),
      updateStatusWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<UserRepository>
    logger = {
      log: jest.fn(),
      warn: jest.fn(),
    }
    repository.findActiveDepartmentById.mockResolvedValue(createDepartment())
    service = new UserService(repository, logger as never)
  })

  it('creates a normal internal user and normalizes username and email', async () => {
    const record = createUserRecord({ username: 'alice', email: 'alice@example.com' })
    repository.create.mockResolvedValue(record)

    const result = await service.create({
      externalId: ' sso-001 ',
      username: ' Alice ',
      displayName: ' Alice ',
      email: ' ALICE@EXAMPLE.COM ',
      phone: ' +86 13800000000 ',
      employeeNumber: ' E001 ',
      departmentId,
    })

    expect(result).toEqual(record)
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: 'sso-001',
        username: 'alice',
        displayName: 'Alice',
        email: 'alice@example.com',
        phone: '+86 13800000000',
        employeeNumber: 'E001',
        userType: 'INTERNAL',
        status: 'ACTIVE',
        isSystem: false,
        lastLoginAt: null,
      }),
    )
  })

  it.each([
    ['username', 'findByUsername', { username: 'alice', displayName: 'Alice' }],
    ['externalId', 'findByExternalId', { username: 'alice', displayName: 'Alice', externalId: 'sso-001' }],
    ['email', 'findByEmail', { username: 'alice', displayName: 'Alice', email: 'alice@example.com' }],
    ['employeeNumber', 'findByEmployeeNumber', { username: 'alice', displayName: 'Alice', employeeNumber: 'E001' }],
  ] as const)('returns conflict when %s already exists', async (field, methodName, dto) => {
    repository[methodName].mockResolvedValue(createUser())

    await expect(service.create(dto)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: `User ${field} already exists`,
    })
  })

  it('rejects missing department on create', async () => {
    repository.findActiveDepartmentById.mockResolvedValue(null)

    await expect(
      service.create({
        username: 'alice',
        displayName: 'Alice',
        departmentId,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Department not found',
    })
  })

  it('does not expose password, token, roles or permissions in returned record', async () => {
    repository.findActiveRecordById.mockResolvedValue(createUserRecord())

    const result = await service.findById(userId)
    const keys = Object.keys(result)

    expect(keys).not.toContain('password')
    expect(keys).not.toContain('token')
    expect(keys).not.toContain('roles')
    expect(keys).not.toContain('permissions')
  })

  it('lists users with pagination, filters, keyword, department summary and relation sorting', async () => {
    const record = createUserRecord()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([record])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      keyword: 'alice',
      departmentId,
      userType: 'INTERNAL',
      status: 'ACTIVE',
      isSystem: false,
      sortBy: 'departmentName',
      sortOrder: 'asc',
    })

    expect(result.items).toEqual([record])
    expect(result.items[0].department?.name).toBe('解决方案组')
    expect(repository.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        deletedAt: null,
        departmentId,
        userType: 'INTERNAL',
        status: 'ACTIVE',
        isSystem: false,
        OR: expect.any(Array),
      }),
      orderBy: [{ department: { name: 'asc' } }, { createdAt: 'desc' }],
      skip: 0,
      take: 20,
    })
  })

  it('returns not found for missing user detail', async () => {
    repository.findActiveRecordById.mockResolvedValue(null)

    await expect(service.findById(userId)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'User not found',
    })
  })

  it('updates a normal user and checks email and employeeNumber uniqueness', async () => {
    repository.findActiveById.mockResolvedValue(createUser())
    repository.findActiveRecordById.mockResolvedValue(createUserRecord({ email: 'alice2@example.com', version: 2 }))
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(userId, {
      displayName: 'Alice New',
      email: ' ALICE2@EXAMPLE.COM ',
      phone: '',
      employeeNumber: 'E002',
      userType: 'EXTERNAL',
      version: 1,
    })

    expect(result.version).toBe(2)
    expect(repository.findByEmail).toHaveBeenCalledWith('alice2@example.com')
    expect(repository.findByEmployeeNumber).toHaveBeenCalledWith('E002')
    expect(repository.updateWithVersion).toHaveBeenCalledWith(userId, 1, {
      displayName: 'Alice New',
      email: 'alice2@example.com',
      phone: null,
      employeeNumber: 'E002',
      userType: 'EXTERNAL',
    })
  })

  it('rejects system userType change but allows displayName update', async () => {
    repository.findActiveById.mockResolvedValue(createUser({ isSystem: true, userType: 'SERVICE' }))

    await expect(
      service.update(userId, {
        displayName: 'System',
        userType: 'INTERNAL',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System user cannot change userType',
    })

    repository.findActiveById.mockResolvedValue(createUser({ isSystem: true, userType: 'SERVICE' }))
    repository.findActiveRecordById.mockResolvedValue(createUserRecord({ isSystem: true, userType: 'SERVICE', displayName: 'System' }))
    repository.updateWithVersion.mockResolvedValue(1)

    await expect(
      service.update(userId, {
        displayName: 'System',
        version: 1,
      }),
    ).resolves.toMatchObject({ displayName: 'System' })
  })

  it('returns version conflict when update fails with active latest user', async () => {
    repository.findActiveById.mockResolvedValue(createUser())
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(userId, {
        displayName: 'Alice New',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'User version conflict',
    })
  })

  it('updates department and clears department with optimistic lock', async () => {
    repository.findActiveById.mockResolvedValue(createUser())
    repository.findActiveRecordById.mockResolvedValue(createUserRecord({ departmentId: null, version: 2 }))
    repository.updateDepartmentWithVersion.mockResolvedValue(1)

    const result = await service.updateDepartment(userId, {
      departmentId: null,
      version: 1,
    })

    expect(result.departmentId).toBeNull()
    expect(repository.updateDepartmentWithVersion).toHaveBeenCalledWith(userId, 1, null)
  })

  it('rejects missing department on department update', async () => {
    repository.findActiveById.mockResolvedValue(createUser())
    repository.findActiveDepartmentById.mockResolvedValue(null)

    await expect(
      service.updateDepartment(userId, {
        departmentId,
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Department not found',
    })
  })

  it('updates normal user status and protects system user from disabled or locked', async () => {
    repository.findActiveById.mockResolvedValue(createUser())
    repository.findActiveRecordById.mockResolvedValue(createUserRecord({ status: 'DISABLED', version: 2 }))
    repository.updateStatusWithVersion.mockResolvedValue(1)

    await expect(
      service.updateStatus(userId, {
        status: 'DISABLED',
        version: 1,
      }),
    ).resolves.toMatchObject({ status: 'DISABLED' })

    repository.findActiveById.mockResolvedValue(createUser({ isSystem: true }))

    await expect(
      service.updateStatus(userId, {
        status: 'LOCKED',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System user cannot be disabled',
    })
  })

  it('soft deletes normal user and rejects system user delete', async () => {
    repository.findActiveById.mockResolvedValue(createUser())
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(userId, 1)).resolves.toBeUndefined()

    repository.findActiveById.mockResolvedValue(createUser({ isSystem: true }))

    await expect(service.delete(userId, 1)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System user cannot be deleted',
    })
  })

  it('uses HTTP 404 for user not found and does not log sensitive fields', async () => {
    repository.findActiveById.mockResolvedValue(null)

    try {
      await service.delete(userId, 1)
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }

    repository.create.mockResolvedValue(createUserRecord())
    await service.create({
      username: 'alice',
      displayName: 'Alice',
      email: 'alice@example.com',
      phone: '+86 13800000000',
      externalId: 'sso-001',
      employeeNumber: 'E001',
    })

    const logPayload = JSON.stringify(logger.log.mock.calls)
    expect(logPayload).not.toContain('alice@example.com')
    expect(logPayload).not.toContain('+86 13800000000')
    expect(logPayload).not.toContain('sso-001')
    expect(logPayload).not.toContain('E001')
  })
})
