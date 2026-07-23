import { HealthService } from './health.service'
import type { AppConfigService } from '../../config/app-config.service'

describe('HealthService', () => {
  it('returns basic service health information', () => {
    const healthService = new HealthService(
      {
        app: {
          nodeEnv: 'test',
          port: 3000,
          apiPrefix: 'api/v1',
          serviceName: 'enterprise-knowledge-workbench-backend',
          serviceVersion: '0.1.0',
          logLevel: 'log',
          corsOrigins: ['http://localhost:5173'],
        },
      } as AppConfigService,
      { checkHealth: jest.fn() } as never,
    )

    const result = healthService.getHealth()

    expect(result.status).toBe('ok')
    expect(result.service).toBe('enterprise-knowledge-workbench-backend')
    expect(result.version).toBe('0.1.0')
    expect(result.environment).toBe('test')
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false)
  })

  it('reports database readiness without exposing infrastructure details', async () => {
    const healthService = new HealthService(
      {} as AppConfigService,
      { checkHealth: jest.fn().mockResolvedValue({ status: 'ok', message: 'Database connection is healthy.' }) } as never,
    )

    const result = await healthService.getReadiness()

    expect(result.status).toBe('ok')
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false)
    expect(Object.keys(result)).toEqual(['status', 'timestamp'])
  })

  it('reports unavailable when database readiness fails', async () => {
    const healthService = new HealthService(
      {} as AppConfigService,
      { checkHealth: jest.fn().mockResolvedValue({ status: 'error', message: 'Database connection failed.' }) } as never,
    )

    await expect(healthService.getReadiness()).resolves.toMatchObject({ status: 'error' })
  })
})
