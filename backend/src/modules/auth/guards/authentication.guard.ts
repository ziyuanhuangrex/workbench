import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { AUTH_IDENTITY_PROVIDER, IS_PUBLIC_ROUTE } from '../auth.constants'
import { AuthService } from '../auth.service'
import type { AuthIdentityProvider } from '../interfaces/auth-identity-provider.interface'
import type { RequestWithCurrentUser } from '../interfaces/request-with-current-user.interface'

@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
    @Inject(AUTH_IDENTITY_PROVIDER)
    private readonly authIdentityProvider: AuthIdentityProvider,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ])

    if (isPublic) {
      return true
    }

    const request = context.switchToHttp().getRequest<RequestWithCurrentUser>()
    const identity = await this.authIdentityProvider.extractIdentity(request)
    request.currentUser = await this.authService.resolveCurrentUser(identity)

    return true
  }
}
