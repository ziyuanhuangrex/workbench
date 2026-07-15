import { Module } from '@nestjs/common'
import { BackendConfigModule } from '../config/backend-config.module'
import { DatabaseModule } from './database/database.module'
import { BackendLoggerModule } from './logger/backend-logger.module'

@Module({
  imports: [BackendConfigModule, BackendLoggerModule, DatabaseModule],
  exports: [BackendConfigModule, BackendLoggerModule, DatabaseModule],
})
export class BackendInfrastructureModule {}
