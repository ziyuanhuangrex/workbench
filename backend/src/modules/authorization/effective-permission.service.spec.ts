import { ERROR_CODES } from '../../common/constants/error-codes'
import { EffectivePermissionRepository } from './effective-permission.repository'
import { EffectivePermissionService } from './effective-permission.service'
import { NoopEffectivePermissionCache } from './noop-effective-permission.cache'

const userId = '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a'

describe('EffectivePermissionService', () => {
  let repository: jest.Mocked<EffectivePermissionRepository>
  let cache: jest.Mocked<NoopEffectivePermissionCache>
  let service: EffectivePermissionService

  beforeEach(() => {
    repository = {
      findEffectivePermissionCodesByUserId: jest.fn(),
    } as unknown as jest.Mocked<EffectivePermissionRepository>
    cache = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<NoopEffectivePermissionCache>
    service = new EffectivePermissionService(repository, cache)
  })

  it('returns empty set when user has no effective roles or permissions', async () => {
    repository.findEffectivePermissionCodesByUserId.mockResolvedValue([])

    const result = await service.getEffectivePermissions(userId)

    expect(result.size).toBe(0)
  })

  it('returns one permission code and does not return Prisma objects', async () => {
    repository.findEffectivePermissionCodesByUserId.mockResolvedValue([{ code: 'user:read' }])

    const result = await service.getEffectivePermissions(userId)

    expect(result).toEqual(new Set(['user:read']))
    expect([...result][0]).toBe('user:read')
  })

  it('deduplicates permissions across multiple roles', async () => {
    repository.findEffectivePermissionCodesByUserId.mockResolvedValue([
      { code: 'user:read' },
      { code: 'user:read' },
      { code: 'role:read' },
    ])

    const result = await service.getEffectivePermissions(userId)

    expect(result).toEqual(new Set(['user:read', 'role:read']))
  })

  it('filters blank permission codes defensively', async () => {
    repository.findEffectivePermissionCodesByUserId.mockResolvedValue([{ code: 'user:read' }, { code: '   ' }])

    const result = await service.getEffectivePermissions(userId)

    expect(result).toEqual(new Set(['user:read']))
  })

  it('uses cache boundary when cache has value', async () => {
    cache.get.mockResolvedValue(new Set(['permission:read']))

    const result = await service.getEffectivePermissions(userId)

    expect(result).toEqual(new Set(['permission:read']))
    expect(repository.findEffectivePermissionCodesByUserId).not.toHaveBeenCalled()
  })

  it('maps repository errors to INTERNAL_ERROR', async () => {
    repository.findEffectivePermissionCodesByUserId.mockRejectedValue(new Error('database error'))

    await expect(service.getEffectivePermissions(userId)).rejects.toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Failed to calculate effective permissions',
    })
  })
})
