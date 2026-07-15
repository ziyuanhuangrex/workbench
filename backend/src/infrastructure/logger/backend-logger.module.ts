import { Module } from '@nestjs/common'
import { BackendLoggerService } from './backend-logger.service'

@Module({
  providers: [BackendLoggerService],
  exports: [BackendLoggerService],
})
export class BackendLoggerModule {}
