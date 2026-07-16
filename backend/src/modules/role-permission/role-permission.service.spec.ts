import { HttpStatus } from '@nestjs/common'
import { Permission, Role, RolePermission, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { DatabaseService } from '../../infrastructure/database/database.service'
import { RolePermissionRecord, RolePermissionRepository } from './role-permission.repository'
import { RolePermissionService } from './role-permission.service'

const roleId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const permissionId = '30e75d33-6247-4cb6-8f8a-39df019ac435'
const rolePermissionId = 'c0feb827-9963-45d1-8844-169517b7bc2a'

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

function createPermission(overrides: Partial<Permission> = {}): Permission {
  const now = new Date('2026-07-16T00:00:00.000Z')

  return {
    id: permissionId,
    code: 'knowledge-package:view',
    name: '查看知识包',
    description: null,
    module: 'knowledge-package',
    action: 'view',
    scope: 'GLOBAL',
    permissionType: 'API',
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

function createRolePermission(overrides: Partial<RolePermission> = {}): RolePermission {
  const now = new Date('2026-07-16T00:00:00.000Z')

  return {
    id: rolePermissionId,
    roleId,
    permissionId,
    grantedBy: 'admin-001',
    note: '默认授权',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createRolePermissionRecord(overrides: Partial<RolePermission> = {}): RolePermissionRecord {
  const item = createRolePermission(overrides)

  return {
    ...item,
    role: {
      id: roleId,
      code: 'solution-admin',
      name: '解决方案管理员',
      roleType: 'CUSTOM',
      isSystem: false,
      isEnabled: true,
    },
    permission: {
      id: permissionId,
      code: 'knowledge-package:view',
      name: '查看知识包',
      module: 'knowledge-package',
      action: 'view',
      scope: 'GLOBAL',
      permissionType: 'API',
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
      target: ['roleId', 'permissionId'],
    },
  })
}

describe('RolePermissionService', () => {
  let repository: jest.Mocked<RolePermissionRepository>
  let databaseService: { runInTransaction: jest.Mock }
  let service: RolePermissionService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findActiveRecordById: jest.fn(),
      findRoleById: jest.fn(),
      findPermissionById: jest.fn(),
      findPermissionsByIds: jest.fn(),
      findActiveByRoleAndPermission: jest.fn(),
      findActiveByRoleAndPermissionIds: jest.fn(),
      findAnyByRoleAndPermission: jest.fn(),
      create: jest.fn(),
      restore: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
      softDeleteByIds: jest.fn(),
    } as unknown as jest.Mocked<RolePermissionRepository>

    databaseService = {
      runInTransaction: jest.fn(<TResult>(operation: (client: Prisma.TransactionClient) => Promise<TResult>) =>
        operation({} as Prisma.TransactionClient),
      ),
    }

    repository.findRoleById.mockResolvedValue(createRole())
    repository.findPermissionById.mockResolvedValue(createPermission())
    repository.findPermissionsByIds.mockResolvedValue([createPermission()])
    repository.findAnyByRoleAndPermission.mockResolvedValue(null)

    service = new RolePermissionService(repository, databaseService as unknown as DatabaseService, {
      log: jest.fn(),
      warn: jest.fn(),
    } as never)
  })

  it('grants a permission to a role', async () => {
    const record = createRolePermissionRecord()
    repository.create.mockResolvedValue(record)

    const result = await service.grant({
      roleId,
      permissionId,
      grantedBy: ' admin-001 ',
      note: ' 默认授权 ',
    })

    expect(result).toEqual(record)
    expect(repository.create).toHaveBeenCalledWith(
      {
        role: {
          connect: {
            id: roleId,
          },
        },
        permission: {
          connect: {
            id: permissionId,
          },
        },
        grantedBy: 'admin-001',
        note: '默认授权',
      },
      expect.anything(),
    )
  })

  it('returns active relation when grant is repeated', async () => {
    const existing = createRolePermissionRecord()
    repository.findAnyByRoleAndPermission.mockResolvedValue(existing)

    const result = await service.grant({
      roleId,
      permissionId,
      grantedBy: 'admin-001',
    })

    expect(result).toEqual(existing)
    expect(repository.create).not.toHaveBeenCalled()
  })

  it('restores a soft deleted relation when granting again', async () => {
    const deletedAt = new Date('2026-07-15T00:00:00.000Z')
    const existing = createRolePermissionRecord({ deletedAt, version: 3 })
    const restored = createRolePermissionRecord({ deletedAt: null, version: 4, note: null })

    repository.findAnyByRoleAndPermission.mockResolvedValue(existing)
    repository.restore.mockResolvedValue(restored)

    const result = await service.grant({
      roleId,
      permissionId,
      grantedBy: 'admin-001',
      note: '',
    })

    expect(result).toEqual(restored)
    expect(repository.restore).toHaveBeenCalledWith(
      existing.id,
      {
        grantedBy: 'admin-001',
        note: null,
      },
      expect.anything(),
    )
  })

  it('returns NOT_FOUND when role does not exist or is soft deleted', async () => {
    repository.findRoleById.mockResolvedValue(null)

    await expect(
      service.grant({
        roleId,
        permissionId,
        grantedBy: 'admin-001',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Role not found',
    })
  })

  it('returns CONFLICT when role is disabled', async () => {
    repository.findRoleById.mockResolvedValue(createRole({ isEnabled: false }))

    await expect(
      service.grant({
        roleId,
        permissionId,
        grantedBy: 'admin-001',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Role is disabled',
    })
  })

  it('returns NOT_FOUND when permission does not exist or is soft deleted', async () => {
    repository.findPermissionById.mockResolvedValue(null)

    await expect(
      service.grant({
        roleId,
        permissionId,
        grantedBy: 'admin-001',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Permission not found',
    })
  })

  it('returns CONFLICT when permission is disabled', async () => {
    repository.findPermissionById.mockResolvedValue(createPermission({ isEnabled: false }))

    await expect(
      service.grant({
        roleId,
        permissionId,
        grantedBy: 'admin-001',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Permission is disabled',
    })
  })

  it('handles unique constraint conflict as idempotent grant', async () => {
    const existing = createRolePermissionRecord()
    repository.create.mockRejectedValue(createUniqueConstraintError())
    repository.findActiveByRoleAndPermission.mockResolvedValue(existing)

    const result = await service.grant({
      roleId,
      permissionId,
      grantedBy: 'admin-001',
    })

    expect(result).toEqual(existing)
  })

  it('lists role permissions with filters, keyword and sorting', async () => {
    const record = createRolePermissionRecord()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([record])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      roleId,
      permissionId,
      keyword: 'knowledge',
      sortBy: 'createdAt',
      sortOrder: 'desc',
    })

    expect(result.items).toEqual([record])
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        role: {
          deletedAt: null,
        },
        permission: {
          deletedAt: null,
        },
        roleId,
        permissionId,
        OR: expect.any(Array),
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('updates relation note with optimistic lock', async () => {
    const current = createRolePermissionRecord()
    const updated = createRolePermissionRecord({ note: null, version: 2 })

    repository.findActiveRecordById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(rolePermissionId, {
      note: '',
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(rolePermissionId, 1, { note: null })
  })

  it('revokes relation with optimistic lock', async () => {
    repository.findActiveRecordById.mockResolvedValue(createRolePermissionRecord())
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.revoke(rolePermissionId, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(rolePermissionId, 1)
  })

  it('returns version conflict when optimistic lock revoke fails', async () => {
    repository.findActiveRecordById.mockResolvedValue(createRolePermissionRecord())
    repository.findActiveById.mockResolvedValue(createRolePermission())
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.revoke(rolePermissionId, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Role permission version conflict',
    })
  })

  it('batch grants permissions using one transaction path', async () => {
    const secondPermissionId = '8cc95637-0829-464b-9d36-ae111c46e383'
    repository.findPermissionsByIds.mockResolvedValue([
      createPermission(),
      createPermission({ id: secondPermissionId, code: 'knowledge-package:edit', action: 'edit' }),
    ])
    repository.create
      .mockResolvedValueOnce(createRolePermissionRecord())
      .mockResolvedValueOnce(createRolePermissionRecord({ id: 'b1161bff-39c4-4ec6-99de-b2d6bcb81a2a', permissionId: secondPermissionId }))

    const result = await service.batchGrant({
      roleId,
      permissionIds: [permissionId, secondPermissionId],
      grantedBy: 'admin-001',
      note: '批量授权',
    })

    expect(result.items).toHaveLength(2)
    expect(result.createdCount).toBe(2)
    expect(result.existingCount).toBe(0)
    expect(result.restoredCount).toBe(0)
    expect(databaseService.runInTransaction).toHaveBeenCalledTimes(1)
  })

  it('fails whole batch grant before create or restore when role is disabled', async () => {
    repository.findRoleById.mockResolvedValue(createRole({ isEnabled: false }))

    await expect(
      service.batchGrant({
        roleId,
        permissionIds: [permissionId],
        grantedBy: 'admin-001',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Role is disabled',
    })

    expect(repository.create).not.toHaveBeenCalled()
    expect(repository.restore).not.toHaveBeenCalled()
  })

  it('fails whole batch grant before create or restore when permission is missing', async () => {
    repository.findPermissionsByIds.mockResolvedValue([])

    await expect(
      service.batchGrant({
        roleId,
        permissionIds: [permissionId],
        grantedBy: 'admin-001',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Permission not found',
    })

    expect(repository.create).not.toHaveBeenCalled()
    expect(repository.restore).not.toHaveBeenCalled()
  })

  it('fails whole batch grant before create or restore when permission is disabled', async () => {
    repository.findPermissionsByIds.mockResolvedValue([createPermission({ isEnabled: false })])

    await expect(
      service.batchGrant({
        roleId,
        permissionIds: [permissionId],
        grantedBy: 'admin-001',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Permission is disabled',
    })

    expect(repository.create).not.toHaveBeenCalled()
    expect(repository.restore).not.toHaveBeenCalled()
  })

  it('batch grants existing, restored and created relations with counters', async () => {
    const restoredPermissionId = '8cc95637-0829-464b-9d36-ae111c46e383'
    const createdPermissionId = '41f019fa-b44d-4e3a-9a2d-2f3052a45123'
    const deletedAt = new Date('2026-07-15T00:00:00.000Z')
    repository.findPermissionsByIds.mockResolvedValue([
      createPermission(),
      createPermission({ id: restoredPermissionId, code: 'knowledge-package:edit', action: 'edit' }),
      createPermission({ id: createdPermissionId, code: 'knowledge-package:delete', action: 'delete' }),
    ])
    repository.findAnyByRoleAndPermission
      .mockResolvedValueOnce(createRolePermissionRecord())
      .mockResolvedValueOnce(createRolePermissionRecord({ id: '467a8689-a0e2-4d85-a2a2-c07b460a931f', permissionId: restoredPermissionId, deletedAt }))
      .mockResolvedValueOnce(null)
    repository.restore.mockResolvedValue(
      createRolePermissionRecord({
        id: '467a8689-a0e2-4d85-a2a2-c07b460a931f',
        permissionId: restoredPermissionId,
        version: 2,
      }),
    )
    repository.create.mockResolvedValue(
      createRolePermissionRecord({
        id: '9e58da98-fec0-4597-8b4e-a5647bdb51da',
        permissionId: createdPermissionId,
      }),
    )

    const result = await service.batchGrant({
      roleId,
      permissionIds: [permissionId, restoredPermissionId, createdPermissionId],
      grantedBy: 'admin-001',
    })

    expect(result.items).toHaveLength(3)
    expect(result.existingCount).toBe(1)
    expect(result.restoredCount).toBe(1)
    expect(result.createdCount).toBe(1)
  })

  it('batch revokes active relations for one role and increments versions through repository', async () => {
    const secondPermissionId = '8cc95637-0829-464b-9d36-ae111c46e383'
    repository.findActiveByRoleAndPermissionIds.mockResolvedValue([
      createRolePermissionRecord({ permissionId }),
      createRolePermissionRecord({ id: 'c802f651-1ad6-4c73-a81f-ebdd09f60cc3', permissionId: secondPermissionId }),
    ])
    repository.softDeleteByIds.mockResolvedValue(2)

    const result = await service.batchRevoke({
      roleId,
      permissionIds: [permissionId, secondPermissionId, '3f08d202-e286-4779-b857-831f3d55e5c9'],
    })

    expect(result).toEqual({
      requestedCount: 3,
      revokedCount: 2,
      notAssignedCount: 1,
    })
    expect(repository.findActiveByRoleAndPermissionIds).toHaveBeenCalledWith(
      roleId,
      [permissionId, secondPermissionId, '3f08d202-e286-4779-b857-831f3d55e5c9'],
      expect.anything(),
    )
    expect(repository.softDeleteByIds).toHaveBeenCalledWith(
      [rolePermissionId, 'c802f651-1ad6-4c73-a81f-ebdd09f60cc3'],
      expect.anything(),
    )
    expect(databaseService.runInTransaction).toHaveBeenCalledTimes(1)
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveRecordById.mockResolvedValue(null)

    try {
      await service.findById(rolePermissionId)
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
