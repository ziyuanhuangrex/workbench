import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { EffectivePermissionRepository } from './effective-permission.repository'
import { EffectivePermissionService } from './effective-permission.service'
import { PermissionGuard } from './guards/permission.guard'
import { NoopEffectivePermissionCache } from './noop-effective-permission.cache'

@Module({
  imports: [BackendInfrastructureModule],
  providers: [
    EffectivePermissionRepository,
    EffectivePermissionService,
    NoopEffectivePermissionCache,
    {
      provide: APP_GUARD,
      useClass: PermissionGuard,
    },
  ],
  exports: [EffectivePermissionService],
})
export class AuthorizationModule {}
