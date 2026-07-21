import { HttpStatus } from '@nestjs/common'
import { KnowledgePackage, Prisma, RecentUsage } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { RecentUsageRecord, RecentUsageRepository } from './recent-usage.repository'
import { RecentUsageService } from './recent-usage.service'

const recentUsageId = 'f28ad3ca-5f44-4d0b-aa64-7fbb92101c29'
const knowledgePackageId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const userKey = '11111111-1111-4111-8111-111111111111'

function createKnowledgePackage(): KnowledgePackage {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: knowledgePackageId,
    code: 'qianfan-package',
    name: '千帆知识包',
    description: null,
    owner: '解决方案组',
    status: 'ACTIVE',
    sortOrder: 0,
    isEnabled: true,
    businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
    businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
    productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
    materialTypeId: '63e31765-e56d-4984-a3b6-5fcf2a5736f5',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
  }
}

function createRecentUsage(overrides: Partial<RecentUsage> = {}): RecentUsage {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: recentUsageId,
    userKey,
    userId: userKey,
    knowledgePackageId,
    lastUsedAt: now,
    useCount: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createRecentUsageRecord(overrides: Partial<RecentUsageRecord> = {}): RecentUsageRecord {
  return {
    ...createRecentUsage(overrides),
    knowledgePackage: {
      id: knowledgePackageId,
      code: 'qianfan-package',
      name: '千帆知识包',
      status: 'ACTIVE',
      isEnabled: true,
      businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
      businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
      productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
      materialTypeId: '63e31765-e56d-4984-a3b6-5fcf2a5736f5',
    },
    ...overrides,
  } as RecentUsageRecord
}

describe('RecentUsageService', () => {
  let repository: jest.Mocked<RecentUsageRepository>
  let service: RecentUsageService
  let databaseService: { runInTransaction: jest.Mock }
  let logger: { log: jest.Mock }

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findActiveRecordById: jest.fn(),
      findActiveKnowledgePackageById: jest.fn(),
      findActiveByUserAndPackage: jest.fn(),
      findAnyByUserAndPackage: jest.fn(),
      create: jest.fn(),
      touch: jest.fn(),
      restore: jest.fn(),
      findActiveIdsBeyondLimit: jest.fn(),
      softDeleteByIds: jest.fn(),
      softDeleteWithVersion: jest.fn(),
      softDeleteByUser: jest.fn(),
    } as unknown as jest.Mocked<RecentUsageRepository>

    repository.findActiveKnowledgePackageById.mockResolvedValue(createKnowledgePackage())
    repository.findActiveByUserAndPackage.mockResolvedValue(null)
    repository.findAnyByUserAndPackage.mockResolvedValue(null)
    repository.findActiveIdsBeyondLimit.mockResolvedValue([])
    repository.softDeleteByIds.mockResolvedValue(0)

    databaseService = {
      runInTransaction: jest.fn(async (operation: (transactionClient: Prisma.TransactionClient) => Promise<unknown>) =>
        operation({} as Prisma.TransactionClient),
      ),
    }
    logger = {
      log: jest.fn(),
    }
    service = new RecentUsageService(repository, databaseService as never, logger as never)
  })

  it('records first recent usage', async () => {
    const recentUsage = createRecentUsageRecord()
    repository.create.mockResolvedValue(recentUsage)

    const result = await service.record({
      userKey: ` ${userKey} `,
      knowledgePackageId,
    })

    expect(result).toEqual(recentUsage)
    expect(repository.create).toHaveBeenCalledWith(
      {
        userKey,
        lastUsedAt: expect.any(Date),
        useCount: 1,
        knowledgePackage: {
          connect: {
            id: knowledgePackageId,
          },
        },
      },
      expect.any(Object),
    )
    expect(databaseService.runInTransaction).toHaveBeenCalledTimes(1)
  })

  it('rejects missing knowledge package', async () => {
    repository.findActiveKnowledgePackageById.mockResolvedValue(null)

    await expect(
      service.record({
        userKey,
        knowledgePackageId,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Knowledge package not found',
    })
  })

  it('touches existing active recent usage instead of creating another record', async () => {
    const existing = createRecentUsageRecord({ useCount: 3, version: 4 })
    const touched = createRecentUsageRecord({ useCount: 4, version: 5 })

    repository.findAnyByUserAndPackage.mockResolvedValue(existing)
    repository.touch.mockResolvedValue(touched)

    const result = await service.record({
      userKey,
      knowledgePackageId,
    })

    expect(result.id).toBe(existing.id)
    expect(result.useCount).toBe(4)
    expect(result.version).toBe(5)
    expect(repository.touch).toHaveBeenCalledWith(existing.id, expect.any(Object))
    expect(repository.findActiveIdsBeyondLimit).toHaveBeenCalledWith(userKey, 50, expect.any(Object))
    expect(repository.softDeleteByIds).toHaveBeenCalledWith([], expect.any(Object))
    expect(repository.create).not.toHaveBeenCalled()
    expect(databaseService.runInTransaction).toHaveBeenCalledTimes(1)
  })

  it('restores soft deleted recent usage with original id', async () => {
    const deleted = createRecentUsageRecord({
      deletedAt: new Date('2026-07-15T01:00:00.000Z'),
      useCount: 2,
      version: 3,
    })
    const restored = createRecentUsageRecord({ deletedAt: null, useCount: 1, version: 4 })

    repository.findAnyByUserAndPackage.mockResolvedValue(deleted)
    repository.restore.mockResolvedValue(restored)

    const result = await service.record({
      userKey,
      knowledgePackageId,
    })

    expect(result.id).toBe(deleted.id)
    expect(result.deletedAt).toBeNull()
    expect(result.useCount).toBe(1)
    expect(result.version).toBe(4)
    expect(repository.restore).toHaveBeenCalledWith(deleted.id, expect.any(Object))
    expect(repository.findActiveIdsBeyondLimit).toHaveBeenCalledWith(userKey, 50, expect.any(Object))
    expect(repository.softDeleteByIds).toHaveBeenCalledWith([], expect.any(Object))
    expect(repository.create).not.toHaveBeenCalled()
    expect(databaseService.runInTransaction).toHaveBeenCalledTimes(1)
  })

  it('touches active record after Prisma unique constraint conflict', async () => {
    const uniqueError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
      meta: {
        target: ['userKey', 'knowledgePackageId'],
      },
    })
    const concurrent = createRecentUsageRecord({ useCount: 1, version: 1 })
    const touched = createRecentUsageRecord({ useCount: 2, version: 2 })

    repository.create.mockRejectedValue(uniqueError)
    repository.findActiveByUserAndPackage.mockResolvedValue(concurrent)
    repository.touch.mockResolvedValue(touched)

    const result = await service.record({
      userKey,
      knowledgePackageId,
    })

    expect(result).toEqual(touched)
    expect(repository.touch).toHaveBeenCalledWith(concurrent.id, expect.any(Object))
    expect(repository.findActiveIdsBeyondLimit).toHaveBeenCalledWith(userKey, 50, expect.any(Object))
    expect(repository.softDeleteByIds).toHaveBeenCalledWith([], expect.any(Object))
    expect(databaseService.runInTransaction).toHaveBeenCalledTimes(2)
  })

  it('does not fake success when unique constraint conflict cannot find active recent usage', async () => {
    const uniqueError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
      meta: {
        target: ['userKey', 'knowledgePackageId'],
      },
    })

    repository.create.mockRejectedValue(uniqueError)
    repository.findActiveByUserAndPackage.mockResolvedValue(null)

    await expect(
      service.record({
        userKey,
        knowledgePackageId,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Recent usage record failed after unique constraint conflict',
    })
  })

  it('does not treat non-unique Prisma errors as duplicate recent usage', async () => {
    const otherError = new Prisma.PrismaClientKnownRequestError('Foreign key failed', {
      code: 'P2003',
      clientVersion: 'test',
    })

    repository.create.mockRejectedValue(otherError)

    await expect(
      service.record({
        userKey,
        knowledgePackageId,
      }),
    ).rejects.toBe(otherError)
  })

  it('prunes records beyond user limit after recording usage', async () => {
    repository.create.mockResolvedValue(createRecentUsageRecord())
    repository.findActiveIdsBeyondLimit.mockResolvedValue(['old-1', 'old-2'])
    repository.softDeleteByIds.mockResolvedValue(2)

    await service.record({
      userKey,
      knowledgePackageId,
    })

    expect(repository.findActiveIdsBeyondLimit).toHaveBeenCalledWith(userKey, 50, expect.any(Object))
    expect(repository.softDeleteByIds).toHaveBeenCalledWith(['old-1', 'old-2'], expect.any(Object))
    expect(databaseService.runInTransaction).toHaveBeenCalledTimes(1)
  })

  it('lists recent usages with user, package, keyword and sorting filters', async () => {
    const recentUsage = createRecentUsageRecord()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([recentUsage])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      userKey: ` ${userKey} `,
      knowledgePackageId,
      keyword: '千帆',
      sortBy: 'lastUsedAt',
      sortOrder: 'desc',
    })

    expect(result.items).toEqual([recentUsage])
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        knowledgePackage: {
          deletedAt: null,
        },
        userKey,
        knowledgePackageId,
        OR: [
          {
            knowledgePackage: {
              code: {
                contains: '千帆',
                mode: 'insensitive',
              },
            },
          },
          {
            knowledgePackage: {
              name: {
                contains: '千帆',
                mode: 'insensitive',
              },
            },
          },
        ],
      },
      orderBy: {
        lastUsedAt: 'desc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('finds recent usage by id', async () => {
    const recentUsage = createRecentUsageRecord()
    repository.findActiveRecordById.mockResolvedValue(recentUsage)

    await expect(service.findById(recentUsageId)).resolves.toEqual(recentUsage)
  })

  it('soft deletes recent usage with optimistic lock', async () => {
    repository.findActiveById.mockResolvedValue(createRecentUsage())
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(recentUsageId, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(recentUsageId, 1)
  })

  it('clears all active recent usages for one user', async () => {
    repository.softDeleteByUser.mockResolvedValue(3)

    const result = await service.clearByUser(` ${userKey} `)

    expect(result).toEqual({ deletedCount: 3 })
    expect(repository.softDeleteByUser).toHaveBeenCalledWith(userKey)
  })

  it('returns not found when recent usage does not exist', async () => {
    repository.findActiveRecordById.mockResolvedValue(null)

    await expect(service.findById(recentUsageId)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Recent usage not found',
    })
  })

  it('returns version conflict when optimistic lock delete fails', async () => {
    repository.findActiveById.mockResolvedValue(createRecentUsage())
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(recentUsageId, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Recent usage version conflict',
    })
  })

  it('logs hashed userKey without logging raw userKey', async () => {
    repository.create.mockResolvedValue(createRecentUsageRecord())

    await service.record({
      userKey,
      knowledgePackageId,
    })

    const logText = logger.log.mock.calls.map((call) => String(call[0])).join('\n')

    expect(logText).toContain('userIdHash=')
    expect(logText).not.toContain(userKey)
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveRecordById.mockResolvedValue(null)

    try {
      await service.findById(recentUsageId)
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
