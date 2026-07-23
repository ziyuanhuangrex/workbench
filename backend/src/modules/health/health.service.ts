import { Injectable } from '@nestjs/common'
import { AppConfigService } from '../../config/app-config.service'
import { DatabaseService } from '../../infrastructure/database/database.service'

export interface HealthResponse {
  status: 'ok'
  service: string
  version: string
  environment: string
  timestamp: string
}

export interface ReadinessResponse {
  status: 'ok' | 'error'
  timestamp: string
}

@Injectable()
export class HealthService {
  constructor(
    private readonly appConfigService: AppConfigService,
    private readonly databaseService: DatabaseService,
  ) {}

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

  async getReadiness(): Promise<ReadinessResponse> {
    const database = await this.databaseService.checkHealth()

    return {
      status: database.status === 'ok' ? 'ok' : 'error',
      timestamp: new Date().toISOString(),
    }
  }
}
