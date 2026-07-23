import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { AppConfigService } from '../../config/app-config.service'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { AuthorizationModule } from '../authorization/authorization.module'
import { DevelopmentAuthAdapter } from './adapters/development-auth.adapter'
import { AUTH_IDENTITY_PROVIDER } from './auth.constants'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { AuthUserRepository } from './auth-user.repository'
import { AuthenticationGuard } from './guards/authentication.guard'

@Module({
  imports: [BackendInfrastructureModule, AuthorizationModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthUserRepository,
    DevelopmentAuthAdapter,
    {
      provide: AUTH_IDENTITY_PROVIDER,
      inject: [AppConfigService, DevelopmentAuthAdapter],
      useFactory: (appConfigService: AppConfigService, developmentAuthAdapter: DevelopmentAuthAdapter) => {
        const { provider } = appConfigService.auth

        if (provider === 'development') {
          return developmentAuthAdapter
        }

        throw new Error(`Unsupported authentication provider: ${provider}`)
      },
    },
    {
      provide: APP_GUARD,
      useClass: AuthenticationGuard,
    },
  ],
})
export class AuthModule {}
