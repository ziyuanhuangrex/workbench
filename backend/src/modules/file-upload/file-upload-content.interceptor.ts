import { CallHandler, ExecutionContext, Injectable, NestInterceptor, Type } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { Observable } from 'rxjs'
import { AppConfigService } from '../../config/app-config.service'

@Injectable()
export class FileUploadContentInterceptor implements NestInterceptor {
  constructor(private readonly appConfigService: AppConfigService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> | Promise<Observable<unknown>> {
    const Interceptor = FileInterceptor('file', {
      limits: {
        fileSize: this.appConfigService.upload.maxSizeBytes,
        files: 1,
      },
    }) as Type<NestInterceptor>
    const interceptor = new Interceptor()

    return interceptor.intercept(context, next)
  }
}
