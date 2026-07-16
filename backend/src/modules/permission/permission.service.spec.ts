import 'reflect-metadata'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { Permission } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { CreatePermissionDto } from './dto/create-permission.dto'
import { UpdatePermissionDto } from './dto/update-permission.dto'
import { PermissionRepository } from './permission.repository'
import { PermissionService } from './permission.service'

function createPermission(overrides: Partial<Permission> = {}): Permission {
  const now = new Date('2026-07-16T00:00:00.000Z')

  return {
    id: '73f945ad-8356-42f3-80e3-064e0c90db2f',
    code: 'knowledge-package:view',
    name: '查看知识包',
    description: '允许查看知识包',
    module: 'knowledge-package',
    action: 'view',
    scope: 'GLOBAL',
    permissionType: 'API',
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

describe('PermissionService', () => {
  let repository: jest.Mocked<PermissionRepository>
  let logger: { log: jest.Mock; warn: jest.Mock }
  let service: PermissionService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByCode: jest.fn(),
      findByModuleAndAction: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<PermissionRepository>
    logger = {
      log: jest.fn(),
      warn: jest.fn(),
    }
    service = new PermissionService(repository, logger as never)
  })

  it('creates an API permission and generates code from normalized module and action', async () => {
    const permission = createPermission()
    repository.findByCode.mockResolvedValue(null)
    repository.findByModuleAndAction.mockResolvedValue(null)
    repository.create.mockResolvedValue(permission)

    const result = await service.create({
      name: ' 查看知识包 ',
      description: '',
      module: ' Knowledge-Package ',
      action: ' View ',
      scope: 'GLOBAL',
      permissionType: 'API',
      isEnabled: true,
      sortOrder: 10,
    })

    expect(result).toEqual(permission)
    expect(repository.findByCode).toHaveBeenCalledWith('knowledge-package:view')
    expect(repository.findByModuleAndAction).toHaveBeenCalledWith('knowledge-package', 'view')
    expect(repository.create).toHaveBeenCalledWith({
      code: 'knowledge-package:view',
      name: '查看知识包',
      description: null,
      module: 'knowledge-package',
      action: 'view',
      scope: 'GLOBAL',
      permissionType: 'API',
      isSystem: false,
      isEnabled: true,
      sortOrder: 10,
    })
  })

  it('creates a MENU permission', async () => {
    const permission = createPermission({
      code: 'system:view-menu',
      module: 'system',
      action: 'view-menu',
      permissionType: 'MENU',
    })
    repository.findByCode.mockResolvedValue(null)
    repository.findByModuleAndAction.mockResolvedValue(null)
    repository.create.mockResolvedValue(permission)

    await expect(
      service.create({
        name: '查看系统菜单',
        module: 'system',
        action: 'view-menu',
        permissionType: 'MENU',
      }),
    ).resolves.toEqual(permission)
  })

  it('rejects code conflicts and module action conflicts', async () => {
    const permission = createPermission()
    repository.findByCode.mockResolvedValueOnce(permission)

    await expect(
      service.create({
        name: '查看知识包',
        module: 'knowledge-package',
        action: 'view',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Permission already exists',
    })

    repository.findByCode.mockResolvedValueOnce(null)
    repository.findByModuleAndAction.mockResolvedValueOnce(permission)

    await expect(
      service.create({
        name: '查看知识包',
        module: 'knowledge-package',
        action: 'view',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Permission already exists',
    })
  })

  it('validates public create payload cannot include code or isSystem', async () => {
    const codeDto = plainToInstance(CreatePermissionDto, {
      code: 'knowledge-package:view',
      name: '查看知识包',
      module: 'knowledge-package',
      action: 'view',
    })
    const isSystemDto = plainToInstance(CreatePermissionDto, {
      isSystem: true,
      name: '查看知识包',
      module: 'knowledge-package',
      action: 'view',
    })

    const codeErrors = await validate(codeDto, { whitelist: true, forbidNonWhitelisted: true })
    const isSystemErrors = await validate(isSystemDto, { whitelist: true, forbidNonWhitelisted: true })

    expect(codeErrors.some((error) => error.property === 'code')).toBe(true)
    expect(isSystemErrors.some((error) => error.property === 'isSystem')).toBe(true)
  })

  it('lists permissions with pagination, keyword and dimension filters', async () => {
    const permission = createPermission()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([permission])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      keyword: '知识包',
      module: 'Knowledge-Package',
      action: 'View',
      scope: 'GLOBAL',
      permissionType: 'API',
      isSystem: false,
      isEnabled: true,
      sortBy: 'module',
      sortOrder: 'asc',
    })

    expect(result.items).toEqual([permission])
    expect(result.pagination.total).toBe(1)
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        module: 'knowledge-package',
        action: 'view',
        scope: 'GLOBAL',
        permissionType: 'API',
        isSystem: false,
        isEnabled: true,
        OR: [
          { code: { contains: '知识包', mode: 'insensitive' } },
          { name: { contains: '知识包', mode: 'insensitive' } },
          { description: { contains: '知识包', mode: 'insensitive' } },
          { module: { contains: '知识包', mode: 'insensitive' } },
          { action: { contains: '知识包', mode: 'insensitive' } },
        ],
      },
      orderBy: [{ module: 'asc' }, { sortOrder: 'asc' }, { code: 'asc' }],
      skip: 0,
      take: 20,
    })
  })

  it('returns not found for missing permission detail', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.findById('73f945ad-8356-42f3-80e3-064e0c90db2f')).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Permission not found',
    })
  })

  it('updates a normal permission and allows scope, permissionType and disable changes', async () => {
    const current = createPermission()
    const updated = createPermission({
      scope: 'DEPARTMENT',
      permissionType: 'BUTTON',
      isEnabled: false,
      version: 2,
    })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      name: '维护知识包',
      description: '',
      scope: 'DEPARTMENT',
      permissionType: 'BUTTON',
      isEnabled: false,
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      name: '维护知识包',
      description: null,
      scope: 'DEPARTMENT',
      permissionType: 'BUTTON',
      isEnabled: false,
      sortOrder: undefined,
    })
  })

  it('distinguishes update not found and version conflict', async () => {
    const current = createPermission()
    repository.findActiveById.mockResolvedValueOnce(null)
    await expect(service.update(current.id, { name: '不存在', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })

    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)
    await expect(service.update(current.id, { name: '旧版本', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Permission version conflict',
    })
  })

  it('validates code, module, action and isSystem cannot be updated', async () => {
    const dto = plainToInstance(UpdatePermissionDto, {
      code: 'file:view',
      module: 'file',
      action: 'view',
      isSystem: true,
      version: 1,
    })

    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true })

    expect(errors.some((error) => error.property === 'code')).toBe(true)
    expect(errors.some((error) => error.property === 'module')).toBe(true)
    expect(errors.some((error) => error.property === 'action')).toBe(true)
    expect(errors.some((error) => error.property === 'isSystem')).toBe(true)
  })

  it('allows system permission to update name, description and sortOrder', async () => {
    const systemPermission = createPermission({ isSystem: true })
    const updated = createPermission({
      ...systemPermission,
      name: '系统查看知识包',
      description: '内置权限说明',
      sortOrder: 1,
      version: 2,
    })
    repository.findActiveById.mockResolvedValueOnce(systemPermission).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(systemPermission.id, {
      name: '系统查看知识包',
      description: '内置权限说明',
      sortOrder: 1,
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(systemPermission.id, 1, {
      name: '系统查看知识包',
      description: '内置权限说明',
      sortOrder: 1,
      isEnabled: undefined,
    })
  })

  it('rejects protected system permission changes', async () => {
    const systemPermission = createPermission({ isSystem: true })
    repository.findActiveById.mockResolvedValue(systemPermission)

    await expect(service.update(systemPermission.id, { scope: 'RESOURCE', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System permission cannot change scope',
    })

    await expect(service.update(systemPermission.id, { permissionType: 'MENU', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System permission cannot change permissionType',
    })

    await expect(service.update(systemPermission.id, { isEnabled: false, version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System permission cannot be disabled',
    })
  })

  it('soft deletes a normal permission', async () => {
    const permission = createPermission()
    repository.findActiveById.mockResolvedValue(permission)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(permission.id, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(permission.id, 1)
  })

  it('rejects system permission deletion', async () => {
    const systemPermission = createPermission({ isSystem: true })
    repository.findActiveById.mockResolvedValue(systemPermission)

    await expect(service.delete(systemPermission.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'System permission cannot be deleted',
    })
  })

  it('distinguishes delete not found and version conflict', async () => {
    const permission = createPermission()
    repository.findActiveById.mockResolvedValueOnce(null)
    await expect(service.delete(permission.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })

    repository.findActiveById.mockResolvedValue(permission)
    repository.softDeleteWithVersion.mockResolvedValue(0)
    await expect(service.delete(permission.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
    })
  })

  it('does not log sensitive fields', async () => {
    const permission = createPermission()
    repository.findByCode.mockResolvedValue(null)
    repository.findByModuleAndAction.mockResolvedValue(null)
    repository.create.mockResolvedValue(permission)

    await service.create({
      name: '查看知识包',
      module: 'knowledge-package',
      action: 'view',
    })

    const logContent = JSON.stringify(logger.log.mock.calls)
    expect(logContent).not.toContain('Authorization')
    expect(logContent).not.toContain('Cookie')
    expect(logContent).not.toContain('Token')
  })
})
