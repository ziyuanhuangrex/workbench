import { Injectable } from '@nestjs/common'
import { AppConfigService } from '../../config/app-config.service'

export interface HealthResponse {
  status: 'ok'
  service: string
  version: string
  environment: string
  timestamp: string
}

@Injectable()
export class HealthService {
  constructor(private readonly appConfigService: AppConfigService) {}

  getHealth(): HealthResponse {
    const config = this.appConfigService.app

    return {
      status: 'ok',
      service: config.serviceName,
      version: config.serviceVersion,
      environment: config.nodeEnv,
      timestamp: new Date().toISOString(),
    }
  }
}
