import { HealthService } from './health.service'
import type { AppConfigService } from '../../config/app-config.service'

describe('HealthService', () => {
  it('returns basic service health information', () => {
    const healthService = new HealthService({
      app: {
        nodeEnv: 'test',
        port: 3000,
        apiPrefix: 'api/v1',
        serviceName: 'enterprise-knowledge-workbench-backend',
        serviceVersion: '0.1.0',
        logLevel: 'log',
        corsOrigins: ['http://localhost:5173'],
      },
    } as AppConfigService)

    const result = healthService.getHealth()

    expect(result.status).toBe('ok')
    expect(result.service).toBe('enterprise-knowledge-workbench-backend')
    expect(result.version).toBe('0.1.0')
    expect(result.environment).toBe('test')
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false)
  })
})
