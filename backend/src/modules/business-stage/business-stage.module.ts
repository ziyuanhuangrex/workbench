import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { BusinessStageController } from './business-stage.controller'
import { BusinessStageRepository } from './business-stage.repository'
import { BusinessStageService } from './business-stage.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [BusinessStageController],
  providers: [BusinessStageRepository, BusinessStageService],
})
export class BusinessStageModule {}
