import { HttpStatus, INestApplication, Logger, RequestMethod, ValidationPipe } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { NextFunction, Response } from 'express'
import { ERROR_CODES } from './common/constants/error-codes'
import { BusinessException } from './common/exceptions/business.exception'
import { GlobalExceptionFilter } from './common/filters/global-exception.filter'
import { RequestLoggingInterceptor } from './common/interceptors/request-logging.interceptor'
import { SuccessResponseInterceptor } from './common/interceptors/success-response.interceptor'
import { RequestIdMiddleware } from './common/middleware/request-id.middleware'
import type { RequestWithId } from './common/types/request-with-id'
import { formatValidationErrors } from './common/utils/validation-error.util'
import { AppConfigService } from './config/app-config.service'
import { BackendLoggerService } from './infrastructure/logger/backend-logger.service'

export function configureApp(app: INestApplication): void {
  const appConfigService = app.get(AppConfigService)
  const logger = app.get(BackendLoggerService)
  const serverConfig = appConfigService.server
  const corsConfig = appConfigService.cors
  const loggingConfig = appConfigService.logging

  Logger.overrideLogger(logger.getEnabledLevels(loggingConfig.level))
  app.useLogger(logger)
  app.use((request: RequestWithId, response: Response, next: NextFunction) =>
    new RequestIdMiddleware().use(request, response, next),
  )
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new BusinessException({
          statusCode: HttpStatus.BAD_REQUEST,
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Request validation failed',
          details: formatValidationErrors(errors),
        }),
    }),
  )
  app.useGlobalFilters(new GlobalExceptionFilter(logger))
  app.useGlobalInterceptors(new RequestLoggingInterceptor(logger), new SuccessResponseInterceptor(app.get(Reflector)))

  app.setGlobalPrefix(serverConfig.apiPrefix, {
    exclude: [
      { path: 'health', method: RequestMethod.GET },
      { path: 'health/ready', method: RequestMethod.GET },
    ],
  })

  app.enableCors({
    origin: corsConfig.origins,
    allowedHeaders: corsConfig.allowedHeaders,
    credentials: false,
  })
}
