import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { ApplicationConfig } from './application/application.config'
import type { AuthConfig } from './auth/auth.config'
import type { CorsConfig } from './cors/cors.config'
import type { DatabaseConfig } from './database/database.config'
import type { LoggingConfig } from './logging/logging.config'
import type { OfficePreviewConfig } from './office-preview/office-preview.config'
import type { ServerConfig } from './server/server.config'
import type { UploadConfig } from './upload/upload.config'
import type { BackendAppConfig, BackendConfiguration } from './configuration'

@Injectable()
export class AppConfigService {
  constructor(private readonly configService: ConfigService<BackendConfiguration, true>) {}

  get app(): BackendAppConfig {
    return this.configService.get('app', { infer: true })
  }

  get application(): ApplicationConfig {
    return this.configService.get('application', { infer: true })
  }

  get server(): ServerConfig {
    return this.configService.get('server', { infer: true })
  }

  get cors(): CorsConfig {
    return this.configService.get('cors', { infer: true })
  }

  get database(): DatabaseConfig {
    return this.configService.get('database', { infer: true })
  }

  get logging(): LoggingConfig {
    return this.configService.get('logging', { infer: true })
  }

  get auth(): AuthConfig {
    return this.configService.get('auth', { infer: true })
  }

  get upload(): UploadConfig {
    return this.configService.get('upload', { infer: true })
  }

  get officePreview(): OfficePreviewConfig {
    return this.configService.get('officePreview', { infer: true })
  }
}
