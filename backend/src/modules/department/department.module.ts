import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { DepartmentController } from './department.controller'
import { DepartmentRepository } from './department.repository'
import { DepartmentService } from './department.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [DepartmentController],
  providers: [DepartmentRepository, DepartmentService],
})
export class DepartmentModule {}
