import { HttpStatus } from '@nestjs/common'
import { Favorite, KnowledgePackage, Prisma } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { FavoriteRecord, FavoriteRepository } from './favorite.repository'
import { FavoriteService } from './favorite.service'

const favoriteId = 'a81e9e46-2b14-463f-87c4-09cbfd542a20'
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

function createFavorite(overrides: Partial<Favorite> = {}): Favorite {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: favoriteId,
    userKey,
    userId: userKey,
    knowledgePackageId,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

function createFavoriteRecord(overrides: Partial<FavoriteRecord> = {}): FavoriteRecord {
  return {
    ...createFavorite(overrides),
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
  } as FavoriteRecord
}

describe('FavoriteService', () => {
  let repository: jest.Mocked<FavoriteRepository>
  let service: FavoriteService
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
      restore: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<FavoriteRepository>

    repository.findActiveKnowledgePackageById.mockResolvedValue(createKnowledgePackage())
    repository.findActiveByUserAndPackage.mockResolvedValue(null)
    repository.findAnyByUserAndPackage.mockResolvedValue(null)

    logger = {
      log: jest.fn(),
    }
    service = new FavoriteService(repository, logger as never)
  })

  it('creates a favorite for a knowledge package', async () => {
    const favorite = createFavoriteRecord()
    repository.create.mockResolvedValue(favorite)

    const result = await service.create({
      userKey: ` ${userKey} `,
      knowledgePackageId,
    })

    expect(result).toEqual(favorite)
    expect(repository.create).toHaveBeenCalledWith({
      userKey,
      knowledgePackage: {
        connect: {
          id: knowledgePackageId,
        },
      },
    })
  })

  it('rejects missing knowledge package', async () => {
    repository.findActiveKnowledgePackageById.mockResolvedValue(null)

    await expect(
      service.create({
        userKey,
        knowledgePackageId,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Knowledge package not found',
    })
  })

  it('returns existing favorite for duplicate active favorite idempotently', async () => {
    const existing = createFavoriteRecord({ version: 3 })
    repository.findAnyByUserAndPackage.mockResolvedValue(existing)

    const result = await service.create({
      userKey,
      knowledgePackageId,
    })

    expect(result.id).toBe(existing.id)
    expect(result.version).toBe(3)
    expect(repository.create).not.toHaveBeenCalled()
    expect(repository.restore).not.toHaveBeenCalled()
  })

  it('restores a soft deleted favorite without creating a new record', async () => {
    const deletedAt = new Date('2026-07-15T01:00:00.000Z')
    const deleted = createFavoriteRecord({ deletedAt, version: 4 })
    const restored = createFavoriteRecord({ deletedAt: null, version: 5 })

    repository.findAnyByUserAndPackage.mockResolvedValue(deleted)
    repository.restore.mockResolvedValue(restored)

    const result = await service.create({
      userKey,
      knowledgePackageId,
    })

    expect(result.id).toBe(deleted.id)
    expect(result.deletedAt).toBeNull()
    expect(result.version).toBe(5)
    expect(repository.restore).toHaveBeenCalledWith(deleted.id)
    expect(repository.create).not.toHaveBeenCalled()
  })

  it('re-queries active favorite after Prisma unique constraint conflict and returns it idempotently', async () => {
    const concurrentFavorite = createFavoriteRecord({ version: 1 })
    const uniqueError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
      meta: {
        target: ['userKey', 'knowledgePackageId'],
      },
    })

    repository.create.mockRejectedValue(uniqueError)
    repository.findActiveByUserAndPackage.mockResolvedValue(concurrentFavorite)

    const result = await service.create({
      userKey,
      knowledgePackageId,
    })

    expect(result).toEqual(concurrentFavorite)
    expect(repository.findActiveByUserAndPackage).toHaveBeenCalledWith(userKey, knowledgePackageId)
  })

  it('does not fake success when unique constraint conflict cannot find active favorite', async () => {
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
      service.create({
        userKey,
        knowledgePackageId,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Favorite create failed after unique constraint conflict',
    })
  })

  it('does not treat non-unique Prisma errors as duplicate favorite', async () => {
    const otherError = new Prisma.PrismaClientKnownRequestError('Foreign key failed', {
      code: 'P2003',
      clientVersion: 'test',
    })

    repository.create.mockRejectedValue(otherError)

    await expect(
      service.create({
        userKey,
        knowledgePackageId,
      }),
    ).rejects.toBe(otherError)
  })

  it('logs hashed userKey without logging raw userKey', async () => {
    repository.create.mockResolvedValue(createFavoriteRecord())

    await service.create({
      userKey,
      knowledgePackageId,
    })

    const logText = logger.log.mock.calls.map((call) => String(call[0])).join('\n')

    expect(logText).toContain('userIdHash=')
    expect(logText).not.toContain(userKey)
  })

  it('returns favorite status', async () => {
    const favorite = createFavoriteRecord()
    repository.findActiveByUserAndPackage.mockResolvedValue(favorite)

    const result = await service.getStatus(userKey, knowledgePackageId)

    expect(result).toEqual({
      isFavorited: true,
      favorite,
    })
  })

  it('lists favorites with user, package, keyword and sorting filters', async () => {
    const favorite = createFavoriteRecord()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([favorite])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      userKey: ` ${userKey} `,
      knowledgePackageId,
      keyword: '千帆',
      sortBy: 'createdAt',
      sortOrder: 'desc',
    })

    expect(result.items).toEqual([favorite])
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
        createdAt: 'desc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('finds favorite by id', async () => {
    const favorite = createFavoriteRecord()
    repository.findActiveRecordById.mockResolvedValue(favorite)

    await expect(service.findById(favoriteId)).resolves.toEqual(favorite)
  })

  it('soft deletes favorite relation with optimistic lock', async () => {
    repository.findActiveById.mockResolvedValue(createFavorite())
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(favoriteId, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(favoriteId, 1)
  })

  it('returns not found when favorite does not exist', async () => {
    repository.findActiveRecordById.mockResolvedValue(null)

    await expect(service.findById(favoriteId)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Favorite not found',
    })
  })

  it('returns version conflict when optimistic lock delete fails', async () => {
    repository.findActiveById.mockResolvedValue(createFavorite())
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(favoriteId, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Favorite version conflict',
    })
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveRecordById.mockResolvedValue(null)

    try {
      await service.findById(favoriteId)
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
