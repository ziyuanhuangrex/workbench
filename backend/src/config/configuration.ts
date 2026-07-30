import { ApplicationConfig, loadApplicationConfig } from './application/application.config'
import { AuthConfig, loadAuthConfig } from './auth/auth.config'
import { CorsConfig, loadCorsConfig } from './cors/cors.config'
import { DatabaseConfig, loadDatabaseConfig } from './database/database.config'
import { loadLoggingConfig, LoggingConfig } from './logging/logging.config'
import { loadOfficePreviewConfig, OfficePreviewConfig } from './office-preview/office-preview.config'
import { loadServerConfig, ServerConfig } from './server/server.config'
import { loadUploadConfig, UploadConfig } from './upload/upload.config'

export interface BackendAppConfig extends ApplicationConfig, ServerConfig {
  logLevel: LoggingConfig['level']
  corsOrigins: CorsConfig['origins']
}

export interface BackendConfiguration {
  application: ApplicationConfig
  server: ServerConfig
  cors: CorsConfig
  database: DatabaseConfig
  logging: LoggingConfig
  auth: AuthConfig
  upload: UploadConfig
  officePreview: OfficePreviewConfig
  app: BackendAppConfig
}

export function configuration(): BackendConfiguration {
  const application = loadApplicationConfig(process.env)
  const server = loadServerConfig(process.env)
  const cors = loadCorsConfig(process.env)
  const database = loadDatabaseConfig(process.env)
  const logging = loadLoggingConfig(process.env)
  const auth = loadAuthConfig(process.env)
  const upload = loadUploadConfig(process.env)
  const officePreview = loadOfficePreviewConfig(process.env)

  return {
    application,
    server,
    cors,
    database,
    logging,
    auth,
    upload,
    officePreview,
    app: {
      ...application,
      ...server,
      logLevel: logging.level,
      corsOrigins: cors.origins,
    },
  }
}
