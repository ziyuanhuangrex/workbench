import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { PermissionController } from './permission.controller'
import { PermissionRepository } from './permission.repository'
import { PermissionService } from './permission.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [PermissionController],
  providers: [PermissionRepository, PermissionService],
})
export class PermissionModule {}
