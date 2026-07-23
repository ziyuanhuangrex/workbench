import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { FileVersionController } from './file-version.controller'
import { FileVersionRepository } from './file-version.repository'
import { FileVersionService } from './file-version.service'
import { OperationAuditModule } from '../operation-audit/operation-audit.module'

@Module({
  imports: [BackendInfrastructureModule, OperationAuditModule],
  controllers: [FileVersionController],
  providers: [FileVersionRepository, FileVersionService],
})
export class FileVersionModule {}
