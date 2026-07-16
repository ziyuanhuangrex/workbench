import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { UserRoleController } from './user-role.controller'
import { UserRoleRepository } from './user-role.repository'
import { UserRoleService } from './user-role.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [UserRoleController],
  providers: [UserRoleRepository, UserRoleService],
})
export class UserRoleModule {}
