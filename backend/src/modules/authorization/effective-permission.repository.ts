import { Injectable } from '@nestjs/common'
import { DatabaseService } from '../../infrastructure/database/database.service'

export interface EffectivePermissionRow {
  code: string
}

@Injectable()
export class EffectivePermissionRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async findEffectivePermissionCodesByUserId(userId: string, now: Date): Promise<EffectivePermissionRow[]> {
    const userRoles = await this.databaseService.userRole.findMany({
      where: {
        userId,
        deletedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        user: {
          id: userId,
          deletedAt: null,
          status: 'ACTIVE',
        },
        role: {
          deletedAt: null,
          isEnabled: true,
        },
      },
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
    })

    return userRoles.flatMap((userRole) =>
      userRole.role.rolePermissions
        .map((rolePermission) => rolePermission.permission.code.trim())
        .filter((code) => code.length > 0)
        .map((code) => ({ code })),
    )
  }
}
