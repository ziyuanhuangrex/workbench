import { Body, Controller, Param, Post, Put, Req, UploadedFile, UseInterceptors } from '@nestjs/common'
import type { RequestWithId } from '../../common/types/request-with-id'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import type { CurrentUser as CurrentUserValue } from '../auth/interfaces/current-user.interface'
import { InitiateFileUploadDto } from './dto/initiate-file-upload.dto'
import { UploadSessionParamDto } from './dto/upload-session-param.dto'
import { FileUploadContentInterceptor } from './file-upload-content.interceptor'
import { CompleteUploadResponse, FileUploadService, InitiateUploadResponse, UploadContentResponse } from './file-upload.service'
import type { UploadedContentFile } from './interfaces/uploaded-content-file.interface'

@Controller('file-uploads')
export class FileUploadController {
  constructor(private readonly fileUploadService: FileUploadService) {}

  @Post('initiate')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.CREATE] })
  initiate(
    @Body() dto: InitiateFileUploadDto,
    @CurrentUser() currentUser: CurrentUserValue,
  ): Promise<InitiateUploadResponse> {
    return this.fileUploadService.initiate(dto, currentUser)
  }

  @Put(':sessionId/content')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.CREATE] })
  @UseInterceptors(FileUploadContentInterceptor)
  uploadContent(
    @Param() params: UploadSessionParamDto,
    @UploadedFile() file: UploadedContentFile | undefined,
    @CurrentUser() currentUser: CurrentUserValue,
  ): Promise<UploadContentResponse> {
    return this.fileUploadService.uploadContent(params.sessionId, file, currentUser)
  }

  @Post(':sessionId/complete')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.CREATE] })
  complete(
    @Param() params: UploadSessionParamDto,
    @CurrentUser() currentUser: CurrentUserValue,
    @Req() request: RequestWithId,
  ): Promise<CompleteUploadResponse> {
    return this.fileUploadService.complete(params.sessionId, currentUser, request.requestId)
  }
}
