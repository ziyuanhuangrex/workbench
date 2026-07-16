import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { RolePermissionController } from './role-permission.controller'
import { RolePermissionRepository } from './role-permission.repository'
import { RolePermissionService } from './role-permission.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [RolePermissionController],
  providers: [RolePermissionRepository, RolePermissionService],
})
export class RolePermissionModule {}
