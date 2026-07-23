import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common'
import { createHash } from 'crypto'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { AppConfigService } from '../../config/app-config.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { EffectivePermissionService } from '../authorization/effective-permission.service'
import { AuthenticatedIdentity } from './interfaces/authenticated-identity.interface'
import { CurrentUser } from './interfaces/current-user.interface'
import { AuthUserRecord, AuthUserRepository } from './auth-user.repository'

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    private readonly authUserRepository: AuthUserRepository,
    private readonly appConfigService: AppConfigService,
    private readonly logger: BackendLoggerService,
    private readonly effectivePermissionService: EffectivePermissionService,
  ) {}

  onModuleInit(): void {
    const { provider } = this.appConfigService.auth
    const { nodeEnv } = this.appConfigService.application

    if (nodeEnv === 'production' && provider === 'development') {
      this.logger.error(
        JSON.stringify({
          authenticationSource: 'DEVELOPMENT',
          deniedReason: 'production_development_provider',
        }),
        undefined,
        'Auth',
      )
      throw new Error('Invalid authentication configuration: development provider cannot be used in production')
    }

    if (provider !== 'development') {
      throw new Error(`Unsupported authentication provider: ${provider}`)
    }
  }

  async resolveCurrentUser(identity: AuthenticatedIdentity): Promise<CurrentUser> {
    const user = await this.findUser(identity)

    if (!user || user.deletedAt !== null) {
      this.logDenied(identity, 'user_not_found')
      throw new BusinessException({
        statusCode: HttpStatus.UNAUTHORIZED,
        code: ERROR_CODES.UNAUTHORIZED,
        message: 'Invalid authentication identity',
      })
    }

    if (user.status === 'DISABLED') {
      this.logDenied(identity, 'user_disabled', user.id, user.status)
      throw new BusinessException({
        statusCode: HttpStatus.FORBIDDEN,
        code: ERROR_CODES.FORBIDDEN,
        message: 'User account is disabled',
      })
    }

    if (user.status === 'LOCKED') {
      this.logDenied(identity, 'user_locked', user.id, user.status)
      throw new BusinessException({
        statusCode: HttpStatus.FORBIDDEN,
        code: ERROR_CODES.FORBIDDEN,
        message: 'User account is locked',
      })
    }

    const permissionCodes = [...await this.effectivePermissionService.getEffectivePermissions(user.id)].sort()
    const currentUser = this.toCurrentUser(user, identity.source, permissionCodes)
    this.logger.log(
      JSON.stringify({
        authenticationSource: identity.source,
        userId: currentUser.id,
        status: currentUser.status,
        usernameHash: this.hashValue(currentUser.username),
        externalIdHash: currentUser.externalId ? this.hashValue(currentUser.externalId) : null,
      }),
      'Auth',
    )

    return currentUser
  }

  private async findUser(identity: AuthenticatedIdentity): Promise<AuthUserRecord | null> {
    if (identity.externalId) {
      return this.authUserRepository.findByExternalId(identity.externalId)
    }

    if (identity.username) {
      return this.authUserRepository.findByUsername(identity.username)
    }

    throw new BusinessException({
      statusCode: HttpStatus.UNAUTHORIZED,
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Missing authentication identity',
    })
  }

  private toCurrentUser(user: AuthUserRecord, authenticationSource: string, permissionCodes: string[]): CurrentUser {
    return {
      id: user.id,
      externalId: user.externalId,
      username: user.username,
      displayName: user.displayName,
      departmentId: user.departmentId,
      userType: user.userType,
      status: user.status,
      isSystem: user.isSystem,
      permissionCodes,
      authenticationSource,
    }
  }

  private logDenied(identity: AuthenticatedIdentity, deniedReason: string, userId?: string, status?: string): void {
    this.logger.warn(
      JSON.stringify({
        authenticationSource: identity.source,
        usernameHash: identity.username ? this.hashValue(identity.username) : null,
        externalIdHash: identity.externalId ? this.hashValue(identity.externalId) : null,
        userId,
        status,
        deniedReason,
      }),
      'Auth',
    )
  }

  private hashValue(value: string): string {
    return createHash('sha256').update(value).digest('hex').slice(0, 12)
  }
}
