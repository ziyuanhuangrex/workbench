import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { RoleController } from './role.controller'
import { RoleRepository } from './role.repository'
import { RoleService } from './role.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [RoleController],
  providers: [RoleRepository, RoleService],
})
export class RoleModule {}
