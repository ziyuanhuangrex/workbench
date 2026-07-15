import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { KnowledgePackageController } from './knowledge-package.controller'
import { KnowledgePackageRepository } from './knowledge-package.repository'
import { KnowledgePackageService } from './knowledge-package.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [KnowledgePackageController],
  providers: [KnowledgePackageRepository, KnowledgePackageService],
})
export class KnowledgePackageModule {}
