import { DatabaseService } from './database.service'
import type { AppConfigService } from '../../config/app-config.service'
import type { BackendLoggerService } from '../logger/backend-logger.service'

describe('DatabaseService', () => {
  it('skips health check when DATABASE_URL is not configured', async () => {
    const service = new DatabaseService(
      {
        database: {},
      } as AppConfigService,
      {
        warn: jest.fn(),
        error: jest.fn(),
      } as unknown as BackendLoggerService,
    )

    await expect(service.checkHealth()).resolves.toEqual({
      status: 'skipped',
      message: 'DATABASE_URL is not configured.',
    })
    await service.$disconnect()
  })
})
