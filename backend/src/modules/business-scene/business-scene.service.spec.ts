import { HttpStatus } from '@nestjs/common'
import { BusinessScene } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { BusinessSceneRepository } from './business-scene.repository'
import { BusinessSceneService } from './business-scene.service'

function createScene(overrides: Partial<BusinessScene> = {}): BusinessScene {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: '4a8cb9aa-13de-49e6-99f1-4100c402e4f9',
    code: 'research',
    name: '研发域',
    description: '研发场景',
    sortOrder: 10,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

describe('BusinessSceneService', () => {
  let repository: jest.Mocked<BusinessSceneRepository>
  let service: BusinessSceneService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByCode: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDelete: jest.fn(),
    } as unknown as jest.Mocked<BusinessSceneRepository>

    service = new BusinessSceneService(repository, {
      log: jest.fn(),
    } as never)
  })

  it('lists active business scenes with pagination metadata', async () => {
    const scene = createScene()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([scene])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      sortBy: 'sortOrder',
      sortOrder: 'asc',
    })

    expect(result.items).toEqual([scene])
    expect(result.pagination.total).toBe(1)
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
      },
      orderBy: {
        sortOrder: 'asc',
      },
      skip: 0,
      take: 20,
    })
  })

  it('rejects duplicate business scene code when creating', async () => {
    repository.findByCode.mockResolvedValue(createScene())

    await expect(
      service.create({
        code: 'research',
        name: '研发域',
        sortOrder: 10,
        isEnabled: true,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Business scene code already exists',
    })
  })

  it('updates a business scene with optimistic lock', async () => {
    const current = createScene()
    const updated = createScene({
      name: '研发域更新',
      version: 2,
    })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      name: '研发域更新',
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      code: undefined,
      name: '研发域更新',
      description: undefined,
      sortOrder: undefined,
      isEnabled: undefined,
    })
  })

  it('returns a version conflict when optimistic lock update fails', async () => {
    const current = createScene()
    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        name: '研发域更新',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Business scene version conflict',
    })
  })

  it('soft deletes an existing business scene', async () => {
    const scene = createScene()
    repository.findActiveById.mockResolvedValue(scene)
    repository.softDelete.mockResolvedValue(1)

    await expect(service.delete(scene.id)).resolves.toBeUndefined()
    expect(repository.softDelete).toHaveBeenCalledWith(scene.id)
  })

  it('returns not found when business scene does not exist', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.findById('4a8cb9aa-13de-49e6-99f1-4100c402e4f9')).rejects.toMatchObject<
      Partial<BusinessException>
    >({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Business scene not found',
    })
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveById.mockResolvedValue(null)

    try {
      await service.findById('4a8cb9aa-13de-49e6-99f1-4100c402e4f9')
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
