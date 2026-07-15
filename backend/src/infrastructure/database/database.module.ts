import { Module } from '@nestjs/common'
import { BackendLoggerModule } from '../logger/backend-logger.module'
import { DatabaseService } from './database.service'

@Module({
  imports: [BackendLoggerModule],
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
