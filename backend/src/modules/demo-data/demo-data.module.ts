import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { OperationAuditModule } from '../operation-audit/operation-audit.module'
import { DemoDataController } from './demo-data.controller'
import { DemoDataRepository } from './demo-data.repository'
import { DemoDataService } from './demo-data.service'

@Module({
  imports: [BackendInfrastructureModule, OperationAuditModule],
  controllers: [DemoDataController],
  providers: [DemoDataRepository, DemoDataService],
})
export class DemoDataModule {}
