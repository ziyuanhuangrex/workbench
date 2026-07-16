import { HttpStatus, Injectable } from '@nestjs/common'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { EffectivePermissionRepository } from './effective-permission.repository'
import { EffectivePermissionCache } from './interfaces/effective-permission-cache.interface'
import { NoopEffectivePermissionCache } from './noop-effective-permission.cache'

@Injectable()
export class EffectivePermissionService {
  constructor(
    private readonly effectivePermissionRepository: EffectivePermissionRepository,
    private readonly permissionCache: NoopEffectivePermissionCache,
  ) {}

  async getEffectivePermissions(userId: string): Promise<ReadonlySet<string>> {
    const cached = await (this.permissionCache as EffectivePermissionCache).get(userId)

    if (cached) {
      return cached
    }

    try {
      const rows = await this.effectivePermissionRepository.findEffectivePermissionCodesByUserId(userId, new Date())
      const permissions = new Set(rows.map((row) => row.code).filter((code) => code.trim().length > 0))
      await (this.permissionCache as EffectivePermissionCache).set(userId, permissions)

      return permissions
    } catch (error) {
      if (error instanceof BusinessException) {
        throw error
      }

      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'Failed to calculate effective permissions',
      })
    }
  }
}
