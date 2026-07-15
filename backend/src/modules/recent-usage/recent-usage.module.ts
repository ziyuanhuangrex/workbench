import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { RecentUsageController } from './recent-usage.controller'
import { RecentUsageRepository } from './recent-usage.repository'
import { RecentUsageService } from './recent-usage.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [RecentUsageController],
  providers: [RecentUsageRepository, RecentUsageService],
})
export class RecentUsageModule {}
