import { readString } from '../config-reader'

export type LogLevel = 'error' | 'warn' | 'log' | 'debug' | 'verbose'

export interface LoggingConfig {
  level: LogLevel
}

export function loadLoggingConfig(env: NodeJS.ProcessEnv): LoggingConfig {
  return {
    level: readString(env.LOG_LEVEL, 'log') as LogLevel,
  }
}
