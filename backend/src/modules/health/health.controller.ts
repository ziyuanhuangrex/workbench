import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import { HealthResponse, HealthService, ReadinessResponse } from './health.service'
import { Public } from '../auth/decorators/public.decorator'

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth(): HealthResponse {
    return this.healthService.getHealth()
  }

  @Get('ready')
  async getReadiness(): Promise<ReadinessResponse> {
    const readiness = await this.healthService.getReadiness()

    if (readiness.status !== 'ok') {
      throw new ServiceUnavailableException(readiness)
    }

    return readiness
  }
}
