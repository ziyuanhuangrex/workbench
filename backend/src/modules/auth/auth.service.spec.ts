import { ExecutionContext, HttpStatus } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { AppConfigService } from '../../config/app-config.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { DevelopmentAuthAdapter } from './adapters/development-auth.adapter'
import { IS_PUBLIC_ROUTE } from './auth.constants'
import { AuthService } from './auth.service'
import { AuthUserRecord, AuthUserRepository } from './auth-user.repository'
import { AuthenticationGuard } from './guards/authentication.guard'
import { EffectivePermissionService } from '../authorization/effective-permission.service'
import type { AuthIdentityProvider } from './interfaces/auth-identity-provider.interface'
import type { RequestWithCurrentUser } from './interfaces/request-with-current-user.interface'

function createAuthUser(overrides: Partial<AuthUserRecord> = {}): AuthUserRecord {
  return {
    id: '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a',
    externalId: null,
    username: 'demo-user',
    displayName: '演示用户',
    departmentId: '7a4f8ceb-cb1f-42c6-92c8-a813b29afb8c',
    userType: 'INTERNAL',
    status: 'ACTIVE',
    isSystem: false,
    deletedAt: null,
    ...overrides,
  }
}

function createConfig(options: { nodeEnv?: string; provider?: 'development' | 'baidu-sso' } = {}): AppConfigService {
  return {
    auth: {
      provider: options.provider ?? 'development',
    },
    application: {
      nodeEnv: options.nodeEnv ?? 'development',
      serviceName: 'test',
      serviceVersion: '0.1.0',
    },
  } as AppConfigService
}

function createRequest(headers: Record<string, string | undefined>): Request {
  return {
    header: (name: string) => headers[name.toLowerCase()],
  } as Request
}

describe('DevelopmentAuthAdapter', () => {
  const adapter = new DevelopmentAuthAdapter()

  it('reads x-dev-user, trims and lowercases username', async () => {
    await expect(adapter.extractIdentity(createRequest({ 'x-dev-user': ' Demo-User ' }))).resolves.toEqual({
      username: 'demo-user',
      source: 'DEVELOPMENT',
    })
  })

  it('rejects missing, blank, uuid and role-like invalid identities', async () => {
    await expect(adapter.extractIdentity(createRequest({}))).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Missing authentication identity',
    })
    await expect(adapter.extractIdentity(createRequest({ 'x-dev-user': '   ' }))).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Invalid authentication identity',
    })
    await expect(
      adapter.extractIdentity(createRequest({ 'x-dev-user': '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a' })),
    ).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHORIZED,
    })
    await expect(adapter.extractIdentity(createRequest({ 'x-dev-user': 'admin role' }))).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHORIZED,
    })
  })
})

describe('AuthService', () => {
  let repository: jest.Mocked<AuthUserRepository>
  let logger: { log: jest.Mock; warn: jest.Mock; error: jest.Mock }
  let effectivePermissionService: jest.Mocked<EffectivePermissionService>

  beforeEach(() => {
    repository = {
      findByUsername: jest.fn(),
      findByExternalId: jest.fn(),
    } as unknown as jest.Mocked<AuthUserRepository>
    logger = {
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    }
    effectivePermissionService = {
      getEffectivePermissions: jest.fn().mockResolvedValue(new Set()),
    } as unknown as jest.Mocked<EffectivePermissionService>
  })

  it('allows development provider in development and test but rejects production', () => {
    expect(
      () => new AuthService(repository, createConfig({ nodeEnv: 'development' }), logger as unknown as BackendLoggerService, effectivePermissionService).onModuleInit(),
    ).not.toThrow()
    expect(
      () => new AuthService(repository, createConfig({ nodeEnv: 'test' }), logger as unknown as BackendLoggerService, effectivePermissionService).onModuleInit(),
    ).not.toThrow()
    expect(() =>
      new AuthService(repository, createConfig({ nodeEnv: 'production' }), logger as unknown as BackendLoggerService, effectivePermissionService).onModuleInit(),
    ).toThrow('Invalid authentication configuration')
  })

  it('rejects unsupported provider on startup', () => {
    expect(() =>
      new AuthService(
        repository,
        createConfig({ nodeEnv: 'development', provider: 'baidu-sso' }),
        logger as unknown as BackendLoggerService,
        effectivePermissionService,
      ).onModuleInit(),
    ).toThrow('Unsupported authentication provider')
  })

  it('maps ACTIVE user by username to stable CurrentUser without sensitive fields', async () => {
    repository.findByUsername.mockResolvedValue(createAuthUser())
    effectivePermissionService.getEffectivePermissions.mockResolvedValue(new Set(['operation-audit:read', 'operation-audit:read']))
    const service = new AuthService(repository, createConfig(), logger as unknown as BackendLoggerService, effectivePermissionService)

    const result = await service.resolveCurrentUser({
      username: 'demo-user',
      source: 'DEVELOPMENT',
    })

    expect(result).toEqual({
      id: '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a',
      externalId: null,
      username: 'demo-user',
      displayName: '演示用户',
      departmentId: '7a4f8ceb-cb1f-42c6-92c8-a813b29afb8c',
      userType: 'INTERNAL',
      status: 'ACTIVE',
      isSystem: false,
      permissionCodes: ['operation-audit:read'],
      authenticationSource: 'DEVELOPMENT',
    })
    expect(Object.keys(result)).not.toContain('email')
    expect(Object.keys(result)).not.toContain('phone')
    expect(Object.keys(result)).not.toContain('employeeNumber')
    expect(Object.keys(result)).not.toContain('roles')
    expect(Object.keys(result)).not.toContain('permissions')
    expect(Object.keys(result)).not.toContain('passwordHash')
    expect(Object.keys(result)).not.toContain('token')
    expect(effectivePermissionService.getEffectivePermissions).toHaveBeenCalledWith(result.id)
  })

  it('returns UNAUTHORIZED for missing or soft deleted user and FORBIDDEN for disabled or locked user', async () => {
    const service = new AuthService(repository, createConfig(), logger as unknown as BackendLoggerService, effectivePermissionService)

    repository.findByUsername.mockResolvedValueOnce(null)
    await expect(service.resolveCurrentUser({ username: 'missing', source: 'DEVELOPMENT' })).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Invalid authentication identity',
    })

    repository.findByUsername.mockResolvedValueOnce(createAuthUser({ deletedAt: new Date() }))
    await expect(service.resolveCurrentUser({ username: 'deleted', source: 'DEVELOPMENT' })).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHORIZED,
    })

    repository.findByUsername.mockResolvedValueOnce(createAuthUser({ status: 'DISABLED' }))
    await expect(service.resolveCurrentUser({ username: 'disabled', source: 'DEVELOPMENT' })).rejects.toMatchObject({
      code: ERROR_CODES.FORBIDDEN,
      message: 'User account is disabled',
    })

    repository.findByUsername.mockResolvedValueOnce(createAuthUser({ status: 'LOCKED' }))
    await expect(service.resolveCurrentUser({ username: 'locked', source: 'DEVELOPMENT' })).rejects.toMatchObject({
      code: ERROR_CODES.FORBIDDEN,
      message: 'User account is locked',
    })
  })

  it('uses externalId lookup when provided and does not create users or update lastLoginAt', async () => {
    repository.findByExternalId.mockResolvedValue(createAuthUser({ externalId: 'sso-001' }))
    const service = new AuthService(repository, createConfig(), logger as unknown as BackendLoggerService, effectivePermissionService)

    await service.resolveCurrentUser({
      externalId: 'sso-001',
      source: 'BAIDU_SSO',
    })

    expect(repository.findByExternalId).toHaveBeenCalledWith('sso-001')
    expect(repository.findByUsername).not.toHaveBeenCalled()
  })

  it('does not log username in plain text and uses usernameHash', async () => {
    repository.findByUsername.mockResolvedValue(createAuthUser())
    const service = new AuthService(repository, createConfig(), logger as unknown as BackendLoggerService, effectivePermissionService)

    await service.resolveCurrentUser({
      username: 'demo-user',
      source: 'DEVELOPMENT',
    })

    const logs = logger.log.mock.calls.map((call) => String(call[0])).join('\n')
    expect(logs).toContain('usernameHash')
    expect(logs).not.toContain('demo-user')
  })
})

describe('AuthenticationGuard', () => {
  function createContext(request: RequestWithCurrentUser): ExecutionContext {
    return {
      getHandler: () => function handler() {},
      getClass: () => class TestController {},
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext
  }

  it('skips Public route without calling adapter', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(true),
    } as unknown as Reflector
    const provider = {
      extractIdentity: jest.fn(),
    } as unknown as jest.Mocked<AuthIdentityProvider>
    const authService = {
      resolveCurrentUser: jest.fn(),
    } as unknown as jest.Mocked<AuthService>
    const guard = new AuthenticationGuard(reflector, authService, provider)

    await expect(guard.canActivate(createContext({} as RequestWithCurrentUser))).resolves.toBe(true)
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(IS_PUBLIC_ROUTE, expect.any(Array))
    expect(provider.extractIdentity).not.toHaveBeenCalled()
  })

  it('resolves identity and attaches CurrentUser for protected route', async () => {
    const request = {} as RequestWithCurrentUser
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector
    const provider = {
      extractIdentity: jest.fn().mockResolvedValue({ username: 'demo-user', source: 'DEVELOPMENT' }),
    } as unknown as jest.Mocked<AuthIdentityProvider>
    const currentUser = {
      id: '2b2f72f9-6db2-4ec0-b21f-c47e50b75a5a',
      externalId: null,
      username: 'demo-user',
      displayName: '演示用户',
      departmentId: null,
      userType: 'INTERNAL',
      status: 'ACTIVE',
      isSystem: false,
      permissionCodes: [],
      authenticationSource: 'DEVELOPMENT',
    }
    const authService = {
      resolveCurrentUser: jest.fn().mockResolvedValue(currentUser),
    } as unknown as jest.Mocked<AuthService>
    const guard = new AuthenticationGuard(reflector, authService, provider)

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true)
    expect(request.currentUser).toEqual(currentUser)
  })

  it('keeps BusinessException for missing request user in decorator semantics', () => {
    const exception = new BusinessException({
      statusCode: HttpStatus.UNAUTHORIZED,
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Missing authentication identity',
    })

    expect(exception.code).toBe(ERROR_CODES.UNAUTHORIZED)
  })
})
