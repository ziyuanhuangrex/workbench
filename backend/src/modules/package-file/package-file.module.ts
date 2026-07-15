import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { PackageFileController } from './package-file.controller'
import { PackageFileRepository } from './package-file.repository'
import { PackageFileService } from './package-file.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [PackageFileController],
  providers: [PackageFileRepository, PackageFileService],
})
export class PackageFileModule {}
