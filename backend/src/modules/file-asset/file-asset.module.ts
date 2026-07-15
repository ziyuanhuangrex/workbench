import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { FileAssetController } from './file-asset.controller'
import { FileAssetRepository } from './file-asset.repository'
import { FileAssetService } from './file-asset.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [FileAssetController],
  providers: [FileAssetRepository, FileAssetService],
})
export class FileAssetModule {}
