import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { MaterialTypeController } from './material-type.controller'
import { MaterialTypeRepository } from './material-type.repository'
import { MaterialTypeService } from './material-type.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [MaterialTypeController],
  providers: [MaterialTypeRepository, MaterialTypeService],
})
export class MaterialTypeModule {}
