import { HttpStatus } from '@nestjs/common'
import { MaterialType } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { MaterialTypeRepository } from './material-type.repository'
import { MaterialTypeService } from './material-type.service'

function createMaterialType(overrides: Partial<MaterialType> = {}): MaterialType {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: '4f4eff7b-559b-4485-b3cf-fb9152a67244',
    code: 'solution-ppt',
    name: '方案PPT',
    description: '方案讲解材料',
    sortOrder: 30,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

describe('MaterialTypeService', () => {
  let repository: jest.Mocked<MaterialTypeRepository>
  let service: MaterialTypeService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByCode: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      softDeleteWithVersion: jest.fn(),
    } as unknown as jest.Mocked<MaterialTypeRepository>

    service = new MaterialTypeService(repository, {
      log: jest.fn(),
    } as never)
  })

  it('lists active material types with keyword search and pagination metadata', async () => {
    const materialType = createMaterialType()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([materialType])

    const result = await service.list({
      page: 1,
      pageSize: 20,
      keyword: 'PPT',
      sortBy: 'sortOrder',
      sortOrder: 'asc',
    })

    expect(result.items).toEqual([materialType])
    expect(result.pagination.total).toBe(1)
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        OR: [
          {
            code: {
              contains: 'PPT',
              mode: 'insensitive',
            },
          },
          {
            name: {
              contains: 'PPT',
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

  it('creates a material type', async () => {
    const materialType = createMaterialType()
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(materialType)

    const result = await service.create({
      code: 'solution-ppt',
      name: '方案PPT',
      description: '方案讲解材料',
      sortOrder: 30,
      isEnabled: true,
    })

    expect(result).toEqual(materialType)
    expect(repository.create).toHaveBeenCalledWith({
      code: 'solution-ppt',
      name: '方案PPT',
      description: '方案讲解材料',
      sortOrder: 30,
      isEnabled: true,
    })
  })

  it('rejects duplicate material type code', async () => {
    repository.findByCode.mockResolvedValue(createMaterialType())

    await expect(
      service.create({
        code: 'solution-ppt',
        name: '方案PPT',
        sortOrder: 30,
        isEnabled: true,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Material type code already exists',
    })
  })

  it('updates a material type with optimistic lock', async () => {
    const current = createMaterialType()
    const updated = createMaterialType({
      name: '方案演示PPT',
      version: 2,
    })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      name: '方案演示PPT',
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      code: undefined,
      name: '方案演示PPT',
      description: undefined,
      sortOrder: undefined,
      isEnabled: undefined,
    })
  })

  it('returns not found when optimistic lock update fails and material type no longer exists', async () => {
    const current = createMaterialType()
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(null)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        name: '方案演示PPT',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Material type not found',
    })
  })

  it('returns version conflict when optimistic lock update fails but material type still exists', async () => {
    const current = createMaterialType()
    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)

    await expect(
      service.update(current.id, {
        name: '方案演示PPT',
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Material type version conflict',
    })
  })

  it('soft deletes an existing material type', async () => {
    const materialType = createMaterialType()
    repository.findActiveById.mockResolvedValue(materialType)
    repository.softDeleteWithVersion.mockResolvedValue(1)

    await expect(service.delete(materialType.id, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(materialType.id, 1)
  })

  it('returns not found when deleting a missing material type', async () => {
    repository.findActiveById.mockResolvedValue(null)

    await expect(service.delete('4f4eff7b-559b-4485-b3cf-fb9152a67244', 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Material type not found',
    })
  })

  it('returns version conflict when soft delete fails but material type still exists', async () => {
    const materialType = createMaterialType()
    repository.findActiveById.mockResolvedValue(materialType)
    repository.softDeleteWithVersion.mockResolvedValue(0)

    await expect(service.delete(materialType.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Material type version conflict',
    })
  })

  it('uses HTTP 404 for not found business exception', async () => {
    repository.findActiveById.mockResolvedValue(null)

    try {
      await service.findById('4f4eff7b-559b-4485-b3cf-fb9152a67244')
      throw new Error('Expected business exception')
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException)
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.NOT_FOUND)
    }
  })
})
