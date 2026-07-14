import { ConsoleLogger, Injectable, LogLevel } from '@nestjs/common'
import type { LogLevel as ConfigLogLevel } from '../../config/logging/logging.config'

const LOG_LEVEL_ORDER: LogLevel[] = ['error', 'warn', 'log', 'debug', 'verbose']

@Injectable()
export class BackendLoggerService extends ConsoleLogger {
  constructor() {
    super('Backend')
  }

  getEnabledLevels(level: ConfigLogLevel): LogLevel[] {
    const levelIndex = LOG_LEVEL_ORDER.indexOf(level)
    return LOG_LEVEL_ORDER.slice(0, levelIndex + 1)
  }
}
