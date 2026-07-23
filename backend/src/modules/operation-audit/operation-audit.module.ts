import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { OperationAuditController } from './operation-audit.controller'
import { OperationAuditRepository } from './operation-audit.repository'
import { OperationAuditService } from './operation-audit.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [OperationAuditController],
  providers: [OperationAuditRepository, OperationAuditService],
  exports: [OperationAuditService],
})
export class OperationAuditModule {}
