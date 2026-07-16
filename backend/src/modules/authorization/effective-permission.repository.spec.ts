import { DatabaseService } from '../../infrastructure/database/database.service'
import { EffectivePermissionRepository } from './effective-permission.repository'

describe('EffectivePermissionRepository', () => {
  it('queries only effective user-role-role-permission-permission chain', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        role: {
          rolePermissions: [
            {
              permission: {
                code: 'user:read',
              },
            },
            {
              permission: {
                code: '',
              },
            },
          ],
        },
      },
    ])
    const repository = new EffectivePermissionRepository({
      userRole: {
        findMany,
      },
    } as unknown as DatabaseService)
    const now = new Date('2026-07-16T00:00:00.000Z')

    const result = await repository.findEffectivePermissionCodesByUserId('user-1', now)

    expect(result).toEqual([{ code: 'user:read' }])
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          deletedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          user: {
            id: 'user-1',
            deletedAt: null,
            status: 'ACTIVE',
          },
          role: {
            deletedAt: null,
            isEnabled: true,
          },
        }),
        select: {
          role: {
            select: {
              rolePermissions: {
                where: {
                  deletedAt: null,
                  permission: {
                    deletedAt: null,
                    isEnabled: true,
                  },
                },
                select: {
                  permission: {
                    select: {
                      code: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
    )
  })
})
