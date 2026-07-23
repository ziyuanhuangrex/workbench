import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { KnowledgePackageController } from './knowledge-package.controller'
import { KnowledgePackageRepository } from './knowledge-package.repository'
import { KnowledgePackageService } from './knowledge-package.service'
import { OperationAuditModule } from '../operation-audit/operation-audit.module'

@Module({
  imports: [BackendInfrastructureModule, OperationAuditModule],
  controllers: [KnowledgePackageController],
  providers: [KnowledgePackageRepository, KnowledgePackageService],
})
export class KnowledgePackageModule {}
