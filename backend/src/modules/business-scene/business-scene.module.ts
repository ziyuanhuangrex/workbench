import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { BusinessSceneController } from './business-scene.controller'
import { BusinessSceneRepository } from './business-scene.repository'
import { BusinessSceneService } from './business-scene.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [BusinessSceneController],
  providers: [BusinessSceneRepository, BusinessSceneService],
})
export class BusinessSceneModule {}
