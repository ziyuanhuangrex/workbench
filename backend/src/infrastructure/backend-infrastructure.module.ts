import { Module } from '@nestjs/common'
import { BackendConfigModule } from '../config/backend-config.module'
import { BackendLoggerService } from './logger/backend-logger.service'

@Module({
  imports: [BackendConfigModule],
  providers: [BackendLoggerService],
  exports: [BackendConfigModule, BackendLoggerService],
})
export class BackendInfrastructureModule {}
