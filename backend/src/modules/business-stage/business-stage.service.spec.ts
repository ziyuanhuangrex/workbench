import { HttpStatus } from '@nestjs/common'
import { BusinessStage } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { BusinessStageRepository } from './business-stage.repository'
import { BusinessStageService } from './business-stage.service'

function createStage(overrides: Partial<BusinessStage> = {}): BusinessStage {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: 'a83646d2-fec2-47db-969d-f86cb372460f',
    code: 'solution',
    name: '方案设计',
    description: '方案设计阶段',
    sortOrder: 20,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

describe('BusinessStageService', () => {
  let repository: jest.Mocked<BusinessStageRepository>
  let service: BusinessStageService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByCode: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<BusinessStageRepository>

    service = new BusinessStageService(repository, {
      log: jest.fn(),
    } as never)
  })

  it('lists active business stages with keyword search and pagination metadata', async () => {
    const stage = createStage()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([stage])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      keyword: '方案',
      sortBy: 'sortOrder',
      sortOrder: 'asc',
    })

    expect(result.items).toEqual([stage])
    expect(result.pagination.total).toBe(1)
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        OR: [
          {
            code: {
              contains: '方案',
              mode: 'insensitive',
            },
          },
          {
            name: {
              contains: '方案',
              mode: 'insensitive',
            },
          },
        ],
      },
      orderBy: {
        sortOrder: 'asc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('creates a business stage', async () => {
    const stage = createStage()
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(stage)

    const result = await service.create({
      code: 'solution',
      name: '方案设计',
      description: '方案设计阶段',
      sortOrder: 20,
      isEnabled: true,
    })

    expect(result).toEqual(stage)
    expect(repository.create).toHaveBeenCalledWith({
      code: 'solution',
      name: '方案设计',
      description: '方案设计阶段',
      sortOrder: 20,
      isEnabled: true,
    })
  })

  it('rejects duplicate business stage code', async () => {
    repository.findByCode.mockResolvedValue(createStage())

    await expect(
      service.create({
        code: 'solution',
        name: '方案设计',
        sortOrder: 20,
        isEnabled: true,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Business stage code already exists',
    })
  })

  it('updates a business stage with optimistic lock', async () => {
    const current = createStage()
    const updated = createStage({
      name: '详细方案设计',
      version: 2,
    })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      name: '详细方案设计',
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      code: undefined,
      name: '详细方案设计',
      description: undefined,
      sortOrder: undefined,
      isEnabled: undefined,
    })
  })

  it('returns not found when optimistic lock update fails and stage no longer exists', async () => {
    const current = createStage()
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(null)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        name: '详细方案设计',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Business stage not found',
    })
  })

  it('returns version conflict when optimistic lock update fails but stage still exists', async () => {
    const current = createStage()
    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        name: '详细方案设计',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Business stage version conflict',
    })
  })

  it('soft deletes an existing business stage', async () => {
    const stage = createStage()
    repository.findActiveById.mockResolvedValue(stage)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(stage.id, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(stage.id, 1)
  })

  it('returns not found when deleting a missing business stage', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.delete('a83646d2-fec2-47db-969d-f86cb372460f', 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Business stage not found',
    })
  })

  it('returns version conflict when soft delete fails but stage still exists', async () => {
    const stage = createStage()
    repository.findActiveById.mockResolvedValue(stage)
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(stage.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Business stage version conflict',
    })
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveById.mockResolvedValue(null)

    try {
      await service.findById('a83646d2-fec2-47db-969d-f86cb372460f')
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
