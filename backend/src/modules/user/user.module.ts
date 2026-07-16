import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { UserController } from './user.controller'
import { UserRepository } from './user.repository'
import { UserService } from './user.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [UserController],
  providers: [UserRepository, UserService],
})
export class UserModule {}
