import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { LocalStorageAdapter } from '../../adapters/storage/local-storage.adapter'
import { FileAssetController } from './file-asset.controller'
import { FileAssetAccessRepository } from './file-asset-access.repository'
import { FileAssetAccessService } from './file-asset-access.service'
import { FileAssetRepository } from './file-asset.repository'
import { FileAssetService } from './file-asset.service'
import { OperationAuditModule } from '../operation-audit/operation-audit.module'
import { OfficePreviewConverter } from './office-preview/office-preview.converter'
import { OfficePreviewProcessRunner } from './office-preview/office-preview-process.runner'

@Module({
  imports: [BackendInfrastructureModule, OperationAuditModule],
  controllers: [FileAssetController],
  providers: [
    FileAssetRepository,
    FileAssetService,
    FileAssetAccessRepository,
    FileAssetAccessService,
    LocalStorageAdapter,
    OfficePreviewConverter,
    OfficePreviewProcessRunner,
  ],
})
export class FileAssetModule {}
