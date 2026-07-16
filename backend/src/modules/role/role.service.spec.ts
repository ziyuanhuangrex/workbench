import 'reflect-metadata'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { Role } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { CreateRoleDto } from './dto/create-role.dto'
import { UpdateRoleDto } from './dto/update-role.dto'
import { RoleRepository } from './role.repository'
import { RoleService } from './role.service'

function createRole(overrides: Partial<Role> = {}): Role {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: '73f945ad-8356-42f3-80e3-064e0c90db2f',
    code: 'viewer',
    name: '只读用户',
    description: '查看知识包',
    roleType: 'CUSTOM',
    isSystem: false,
    isEnabled: true,
    sortOrder: 10,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

describe('RoleService', () => {
  let repository: jest.Mocked<RoleRepository>
  let logger: { log: jest.Mock; warn: jest.Mock }
  let service: RoleService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByCode: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<RoleRepository>
    logger = {
      log: jest.fn(),
      warn: jest.fn(),
    }
    service = new RoleService(repository, logger as never)
  })

  it('creates a CUSTOM role and normalizes code to lowercase', async () => {
    const role = createRole({ code: 'viewer', roleType: 'CUSTOM' })
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(role)

    const result = await service.create({
      code: ' Viewer ',
      name: ' 只读用户 ',
      description: '',
      roleType: 'CUSTOM',
      isEnabled: true,
      sortOrder: 10,
    })

    expect(result).toEqual(role)
    expect(repository.findByCode).toHaveBeenCalledWith('viewer')
    expect(repository.create).toHaveBeenCalledWith({
      code: 'viewer',
      name: '只读用户',
      description: null,
      roleType: 'CUSTOM',
      isSystem: false,
      isEnabled: true,
      sortOrder: 10,
    })
  })

  it('creates a BUSINESS role', async () => {
    const role = createRole({ code: 'maintainer', roleType: 'BUSINESS' })
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(role)

    await expect(
      service.create({
        code: 'maintainer',
        name: '资料维护人员',
        roleType: 'BUSINESS',
      }),
    ).resolves.toEqual(role)

    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ roleType: 'BUSINESS', isSystem: false }))
  })

  it('rejects duplicate code including soft deleted records', async () => {
    repository.findByCode.mockResolvedValue(createRole({ deletedAt: new Date() }))

    await expect(service.create({ code: 'viewer', name: '只读用户' })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Role code already exists',
    })
  })

  it('rejects SYSTEM role creation through service guard', async () => {
    await expect(
      service.create({
        code: 'admin',
        name: '系统管理员',
        roleType: 'SYSTEM' as never,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.BAD_REQUEST,
      message: 'System role cannot be created by public API',
    })
  })

  it('validates that public create payload cannot include SYSTEM or isSystem', async () => {
    const systemRoleTypeDto = plainToInstance(CreateRoleDto, {
      code: 'admin',
      name: '系统管理员',
      roleType: 'SYSTEM',
    })
    const isSystemDto = plainToInstance(CreateRoleDto, {
      code: 'admin',
      name: '系统管理员',
      isSystem: true,
    })

    const systemRoleTypeErrors = await validate(systemRoleTypeDto)
    const isSystemErrors = await validate(isSystemDto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    })

    expect(systemRoleTypeErrors.some((error) => error.property === 'roleType')).toBe(true)
    expect(isSystemErrors.some((error) => error.property === 'isSystem')).toBe(true)
  })

  it('lists roles with pagination, keyword, roleType, isSystem and isEnabled filters', async () => {
    const role = createRole()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([role])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      keyword: '只读',
      roleType: 'CUSTOM',
      isSystem: false,
      isEnabled: true,
      sortBy: 'roleType',
      sortOrder: 'desc',
    })

    expect(result.items).toEqual([role])
    expect(result.pagination.total).toBe(1)
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        roleType: 'CUSTOM',
        isSystem: false,
        isEnabled: true,
        OR: [
          { code: { contains: '只读', mode: 'insensitive' } },
          { name: { contains: '只读', mode: 'insensitive' } },
          { description: { contains: '只读', mode: 'insensitive' } },
        ],
      },
      orderBy: {
        roleType: 'desc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('returns not found for missing role detail', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.findById('73f945ad-8356-42f3-80e3-064e0c90db2f')).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Role not found',
    })
  })

  it('updates a normal role and switches between BUSINESS and CUSTOM', async () => {
    const current = createRole({ roleType: 'CUSTOM' })
    const updated = createRole({ roleType: 'BUSINESS', isEnabled: false, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      name: '维护人员',
      description: '',
      roleType: 'BUSINESS',
      isEnabled: false,
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      name: '维护人员',
      description: null,
      roleType: 'BUSINESS',
      isEnabled: false,
      sortOrder: undefined,
    })
  })

  it('distinguishes update not found and version conflict', async () => {
    const current = createRole()
    repository.findActiveById.mockResolvedValueOnce(null)
    await expect(service.update(current.id, { name: '不存在', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })

    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)
    await expect(service.update(current.id, { name: '旧版本', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Role version conflict',
    })
  })

  it('validates code and isSystem cannot be updated by DTO whitelist', async () => {
    const codeDto = plainToInstance(UpdateRoleDto, {
      code: 'new-code',
      version: 1,
    })
    const isSystemDto = plainToInstance(UpdateRoleDto, {
      isSystem: true,
      version: 1,
    })

    const codeErrors = await validate(codeDto, { whitelist: true, forbidNonWhitelisted: true })
    const isSystemErrors = await validate(isSystemDto, { whitelist: true, forbidNonWhitelisted: true })

    expect(codeErrors.some((error) => error.property === 'code')).toBe(true)
    expect(isSystemErrors.some((error) => error.property === 'isSystem')).toBe(true)
  })

  it('allows system role to update name, description and sortOrder', async () => {
    const systemRole = createRole({ code: 'admin', roleType: 'SYSTEM', isSystem: true })
    const updated = createRole({ ...systemRole, name: '系统管理员', description: '平台管理员', sortOrder: 1, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(systemRole).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(systemRole.id, {
      name: '系统管理员',
      description: '平台管理员',
      sortOrder: 1,
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(systemRole.id, 1, {
      name: '系统管理员',
      description: '平台管理员',
      sortOrder: 1,
      isEnabled: undefined,
    })
  })

  it('rejects system role roleType changes and disable attempts', async () => {
    const systemRole = createRole({ code: 'admin', roleType: 'SYSTEM', isSystem: true })
    repository.findActiveById.mockResolvedValue(systemRole)

    await expect(service.update(systemRole.id, { roleType: 'CUSTOM', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System role cannot change roleType',
    })

    await expect(service.update(systemRole.id, { isEnabled: false, version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System role cannot be disabled',
    })
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('deniedOperation'), 'Role')
  })

  it('allows normal roles to be disabled', async () => {
    const current = createRole()
    const updated = createRole({ isEnabled: false, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    await expect(service.update(current.id, { isEnabled: false, version: 1 })).resolves.toEqual(updated)
  })

  it('soft deletes a normal role', async () => {
    const role = createRole()
    repository.findActiveById.mockResolvedValue(role)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(role.id, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(role.id, 1)
  })

  it('rejects system role deletion', async () => {
    const systemRole = createRole({ roleType: 'SYSTEM', isSystem: true })
    repository.findActiveById.mockResolvedValue(systemRole)

    await expect(service.delete(systemRole.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System role cannot be deleted',
    })
  })

  it('distinguishes delete not found and version conflict', async () => {
    const role = createRole()
    repository.findActiveById.mockResolvedValueOnce(null)
    await expect(service.delete(role.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })

    repository.findActiveById.mockResolvedValue(role)
    repository.softDeleteWithVersion.mockResolvedValue(0)
    await expect(service.delete(role.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
    })
  })

  it('does not log sensitive fields', async () => {
    const role = createRole()
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(role)

    await service.create({
      code: 'viewer',
      name: '只读用户',
    })

    const logContent = JSON.stringify(logger.log.mock.calls)
    expect(logContent).not.toContain('Authorization')
    expect(logContent).not.toContain('Cookie')
    expect(logContent).not.toContain('Token')
  })
})
