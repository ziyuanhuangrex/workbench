import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from './infrastructure/backend-infrastructure.module'
import { HealthModule } from './modules/health/health.module'
import { SystemModule } from './modules/system/system.module'

@Module({
  imports: [BackendInfrastructureModule, HealthModule, SystemModule],
})
export class AppModule {}
