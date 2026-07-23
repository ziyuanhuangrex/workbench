import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { configureApp } from './bootstrap'
import { AppConfigService } from './config/app-config.service'

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  app.set('trust proxy', 1)
  app.enableShutdownHooks()
  configureApp(app)

  await app.listen(app.get(AppConfigService).server.port)
}

void bootstrap()
