import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { AppConfigService } from '../../config/app-config.service'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { AuthorizationModule } from '../authorization/authorization.module'
import { DevelopmentAuthAdapter } from './adapters/development-auth.adapter'
import { BaiduSsoAuthAdapter } from './adapters/baidu-sso-auth.adapter'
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
    BaiduSsoAuthAdapter,
    {
      provide: AUTH_IDENTITY_PROVIDER,
      inject: [AppConfigService, DevelopmentAuthAdapter, BaiduSsoAuthAdapter],
      useFactory: (
        appConfigService: AppConfigService,
        developmentAuthAdapter: DevelopmentAuthAdapter,
        baiduSsoAuthAdapter: BaiduSsoAuthAdapter,
      ) => {
        const { provider } = appConfigService.auth
        const { nodeEnv } = appConfigService.application

        if (provider === 'development') {
          if (nodeEnv === 'production') {
            throw new Error('Invalid authentication configuration: development provider cannot be used in production')
          }
          return developmentAuthAdapter
        }
        if (provider === 'baidu-sso') {
          return baiduSsoAuthAdapter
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
