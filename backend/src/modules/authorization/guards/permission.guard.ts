import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { createHash } from 'crypto'
import { ERROR_CODES } from '../../../common/constants/error-codes'
import { BusinessException } from '../../../common/exceptions/business.exception'
import { BackendLoggerService } from '../../../infrastructure/logger/backend-logger.service'
import { IS_PUBLIC_ROUTE } from '../../auth/auth.constants'
import type { RequestWithCurrentUser } from '../../auth/interfaces/request-with-current-user.interface'
import { REQUIRED_PERMISSIONS_METADATA } from '../authorization.constants'
import { EffectivePermissionService } from '../effective-permission.service'
import { RequiredPermissionsMetadata } from '../interfaces/required-permissions.interface'
import { hasRequiredPermissions } from '../permission-matcher'
import { PermissionMatchMode } from '../permission-match-mode.enum'

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly effectivePermissionService: EffectivePermissionService,
    private readonly logger: BackendLoggerService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ])

    if (isPublic) {
      return true
    }

    const required = this.reflector.getAllAndOverride<RequiredPermissionsMetadata>(REQUIRED_PERMISSIONS_METADATA, [
      context.getHandler(),
      context.getClass(),
    ])

    if (!required) {
      return true
    }

    this.validateMetadata(required)

    const request = context.switchToHttp().getRequest<RequestWithCurrentUser>()
    const currentUser = request.currentUser

    if (!currentUser) {
      throw new BusinessException({
        statusCode: HttpStatus.UNAUTHORIZED,
        code: ERROR_CODES.UNAUTHORIZED,
        message: 'Missing authentication identity',
      })
    }

    const effectivePermissions = await this.effectivePermissionService.getEffectivePermissions(currentUser.id)
    const allowed = hasRequiredPermissions({
      effectivePermissions,
      requiredPermissions: required.permissions,
      mode: required.mode,
    })

    if (allowed) {
      return true
    }

    this.logger.warn(
      JSON.stringify({
        userIdHash: this.hashValue(currentUser.id),
        requiredPermissionCodes: required.permissions,
        matchMode: required.mode,
        route: request.originalUrl,
        method: request.method,
      }),
      'Authorization',
    )

    throw new BusinessException({
      statusCode: HttpStatus.FORBIDDEN,
      code: ERROR_CODES.FORBIDDEN,
      message: 'Insufficient permissions',
    })
  }

  private validateMetadata(metadata: RequiredPermissionsMetadata): void {
    if (!Array.isArray(metadata.permissions) || metadata.permissions.some((permission) => !permission.trim())) {
      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'Invalid permission metadata',
      })
    }

    if (![PermissionMatchMode.ANY, PermissionMatchMode.ALL].includes(metadata.mode)) {
      throw new BusinessException({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'Invalid permission metadata',
      })
    }
  }

  private hashValue(value: string): string {
    return createHash('sha256').update(value).digest('hex').slice(0, 12)
  }
}
