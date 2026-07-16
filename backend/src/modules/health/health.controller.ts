import { Controller, Get } from '@nestjs/common'
import { HealthResponse, HealthService } from './health.service'
import { Public } from '../auth/decorators/public.decorator'

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth(): HealthResponse {
    return this.healthService.getHealth()
  }
}
