import { Module } from '@nestjs/common'
import { LocalStorageAdapter } from '../../adapters/storage/local-storage.adapter'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { FileUploadContentInterceptor } from './file-upload-content.interceptor'
import { FileUploadController } from './file-upload.controller'
import { FileUploadRepository } from './file-upload.repository'
import { FileUploadService } from './file-upload.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [FileUploadController],
  providers: [FileUploadRepository, FileUploadService, LocalStorageAdapter, FileUploadContentInterceptor],
})
export class FileUploadModule {}
