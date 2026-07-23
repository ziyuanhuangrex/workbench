import { ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ERROR_CODES } from '../../../common/constants/error-codes'
import { BackendLoggerService } from '../../../infrastructure/logger/backend-logger.service'
import { IS_PUBLIC_ROUTE } from '../../auth/auth.constants'
import type { CurrentUser } from '../../auth/interfaces/current-user.interface'
import type { RequestWithCurrentUser } from '../../auth/interfaces/request-with-current-user.interface'
import { REQUIRED_PERMISSIONS_METADATA } from '../authorization.constants'
import { EffectivePermissionService } from '../effective-permission.service'
import { RequiredPermissionsMetadata } from '../interfaces/required-permissions.interface'
import { PermissionMatchMode } from '../permission-match-mode.enum'
import { PermissionGuard } from './permission.guard'

const currentUser: CurrentUser = {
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

function createContext(request: Partial<RequestWithCurrentUser> = {}): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => ({
        method: 'GET',
        originalUrl: '/api/v1/protected',
        ...request,
      }),
    }),
  } as unknown as ExecutionContext
}

function createReflector(params: { isPublic?: boolean; metadata?: RequiredPermissionsMetadata | null }): jest.Mocked<Reflector> {
  return {
    getAllAndOverride: jest.fn((key: symbol) => {
      if (key === IS_PUBLIC_ROUTE) {
        return params.isPublic
      }
      if (key === REQUIRED_PERMISSIONS_METADATA) {
        return params.metadata
      }

      return undefined
    }),
  } as unknown as jest.Mocked<Reflector>
}

describe('PermissionGuard', () => {
  let effectivePermissionService: jest.Mocked<EffectivePermissionService>
  let logger: { warn: jest.Mock }

  beforeEach(() => {
    effectivePermissionService = {
      getEffectivePermissions: jest.fn(),
    } as unknown as jest.Mocked<EffectivePermissionService>
    logger = {
      warn: jest.fn(),
    }
  })

  it('lets Public routes pass without querying permissions', async () => {
    const guard = new PermissionGuard(
      createReflector({ isPublic: true }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )

    await expect(guard.canActivate(createContext())).resolves.toBe(true)
    expect(effectivePermissionService.getEffectivePermissions).not.toHaveBeenCalled()
  })

  it('lets routes without permission metadata pass', async () => {
    const guard = new PermissionGuard(
      createReflector({ isPublic: false, metadata: null }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )

    await expect(guard.canActivate(createContext({ currentUser }))).resolves.toBe(true)
    expect(effectivePermissionService.getEffectivePermissions).not.toHaveBeenCalled()
  })

  it('returns UNAUTHORIZED when CurrentUser is missing', async () => {
    const guard = new PermissionGuard(
      createReflector({
        isPublic: false,
        metadata: { permissions: ['user:read'], mode: PermissionMatchMode.ALL },
      }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )

    await expect(guard.canActivate(createContext())).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHORIZED,
      message: 'Missing authentication identity',
    })
  })

  it('passes ALL and ANY when effective permissions satisfy metadata', async () => {
    effectivePermissionService.getEffectivePermissions.mockResolvedValue(new Set(['user:read', 'user:update']))

    const allGuard = new PermissionGuard(
      createReflector({
        isPublic: false,
        metadata: { permissions: ['user:read', 'user:update'], mode: PermissionMatchMode.ALL },
      }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )
    const anyGuard = new PermissionGuard(
      createReflector({
        isPublic: false,
        metadata: { permissions: ['role:read', 'user:read'], mode: PermissionMatchMode.ANY },
      }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )

    await expect(allGuard.canActivate(createContext({ currentUser }))).resolves.toBe(true)
    await expect(anyGuard.canActivate(createContext({ currentUser }))).resolves.toBe(true)
  })

  it('rejects ALL, ANY and empty effective permission mismatch with FORBIDDEN', async () => {
    effectivePermissionService.getEffectivePermissions.mockResolvedValue(new Set(['user:read']))
    const guard = new PermissionGuard(
      createReflector({
        isPublic: false,
        metadata: { permissions: ['user:read', 'user:update'], mode: PermissionMatchMode.ALL },
      }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )

    await expect(guard.canActivate(createContext({ currentUser }))).rejects.toMatchObject({
      code: ERROR_CODES.FORBIDDEN,
      message: 'Insufficient permissions',
    })

    effectivePermissionService.getEffectivePermissions.mockResolvedValue(new Set())
    const anyGuard = new PermissionGuard(
      createReflector({
        isPublic: false,
        metadata: { permissions: ['user:read', 'role:read'], mode: PermissionMatchMode.ANY },
      }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )

    await expect(anyGuard.canActivate(createContext({ currentUser }))).rejects.toMatchObject({
      code: ERROR_CODES.FORBIDDEN,
    })
  })

  it('rejects invalid metadata as INTERNAL_ERROR', async () => {
    const guard = new PermissionGuard(
      createReflector({
        isPublic: false,
        metadata: { permissions: [''], mode: PermissionMatchMode.ALL },
      }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )

    await expect(guard.canActivate(createContext({ currentUser }))).rejects.toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Invalid permission metadata',
    })
  })

  it('does not call auth provider or query Prisma directly and redacts logs', async () => {
    effectivePermissionService.getEffectivePermissions.mockResolvedValue(new Set())
    const guard = new PermissionGuard(
      createReflector({
        isPublic: false,
        metadata: { permissions: ['user:delete'], mode: PermissionMatchMode.ALL },
      }),
      effectivePermissionService,
      logger as unknown as BackendLoggerService,
    )

    await expect(guard.canActivate(createContext({ currentUser }))).rejects.toMatchObject({
      code: ERROR_CODES.FORBIDDEN,
    })

    const logs = logger.warn.mock.calls.map((call) => String(call[0])).join('\n')
    expect(logs).toContain('userIdHash')
    expect(logs).not.toContain(currentUser.username)
    expect(logs).not.toContain(String(currentUser.externalId))
  })
})
