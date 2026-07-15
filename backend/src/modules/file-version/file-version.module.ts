import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { FileVersionController } from './file-version.controller'
import { FileVersionRepository } from './file-version.repository'
import { FileVersionService } from './file-version.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [FileVersionController],
  providers: [FileVersionRepository, FileVersionService],
})
export class FileVersionModule {}
