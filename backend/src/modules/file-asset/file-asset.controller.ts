import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query, Req, Res } from '@nestjs/common'
import { FileAsset } from '@prisma/client'
import type { Request, Response } from 'express'
import { PaginatedResponse } from '../../common/response/pagination'
import type { RequestWithId } from '../../common/types/request-with-id'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import type { CurrentUser as CurrentUserValue } from '../auth/interfaces/current-user.interface'
import { CreateFileAssetDto } from './dto/create-file-asset.dto'
import { DeleteFileAssetQueryDto } from './dto/delete-file-asset-query.dto'
import { FileAssetParamDto } from './dto/file-asset-param.dto'
import { ListFileAssetsQueryDto } from './dto/list-file-assets-query.dto'
import { UpdateFileAssetDto } from './dto/update-file-asset.dto'
import { FileAssetAccessService, FileAccessAction, FileAccessDescriptor } from './file-asset-access.service'
import { FileAssetService } from './file-asset.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('file-assets')
export class FileAssetController {
  constructor(
    private readonly fileAssetService: FileAssetService,
    private readonly fileAssetAccessService: FileAssetAccessService,
  ) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.READ] })
  list(@Query() query: ListFileAssetsQueryDto): Promise<PaginatedResponse<FileAsset>> {
    return this.fileAssetService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.READ] })
  findById(@Param() params: FileAssetParamDto): Promise<FileAsset> {
    return this.fileAssetService.findById(params.id)
  }

  @Get(':id/download')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.READ] })
  async download(
    @Param() params: FileAssetParamDto,
    @CurrentUser() currentUser: CurrentUserValue,
    @Req() request: Request & RequestWithId,
    @Res() response: Response,
  ): Promise<void> {
    const descriptor = await this.fileAssetAccessService.prepareDownload(params.id, currentUser, request.requestId)
    this.pipeFileResponse(response, descriptor, 'DOWNLOAD', request.requestId)
  }

  @Get(':id/preview')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.READ] })
  async preview(
    @Param() params: FileAssetParamDto,
    @CurrentUser() currentUser: CurrentUserValue,
    @Req() request: Request & RequestWithId,
    @Res() response: Response,
  ): Promise<void> {
    const descriptor = await this.fileAssetAccessService.preparePreview(params.id, currentUser, request.requestId)
    this.pipeFileResponse(response, descriptor, 'PREVIEW', request.requestId)
  }

  @Get(':id/versions/:versionId/download')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.READ] })
  async downloadVersion(
    @Param() params: FileAssetParamDto & { versionId: string },
    @CurrentUser() currentUser: CurrentUserValue,
    @Req() request: Request & RequestWithId,
    @Res() response: Response,
  ): Promise<void> {
    const descriptor = await this.fileAssetAccessService.prepareVersionDownload(
      params.id,
      params.versionId,
      currentUser,
      request.requestId,
    )
    this.pipeFileResponse(response, descriptor, 'DOWNLOAD', request.requestId)
  }

  @Get(':id/versions/:versionId/preview')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.READ] })
  async previewVersion(
    @Param() params: FileAssetParamDto & { versionId: string },
    @CurrentUser() currentUser: CurrentUserValue,
    @Req() request: Request & RequestWithId,
    @Res() response: Response,
  ): Promise<void> {
    const descriptor = await this.fileAssetAccessService.prepareVersionPreview(
      params.id,
      params.versionId,
      currentUser,
      request.requestId,
    )
    this.pipeFileResponse(response, descriptor, 'PREVIEW', request.requestId)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.CREATE] })
  create(@Body() dto: CreateFileAssetDto): Promise<FileAsset> {
    return this.fileAssetService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.UPDATE] })
  update(@Param() params: FileAssetParamDto, @Body() dto: UpdateFileAssetDto): Promise<FileAsset> {
    return this.fileAssetService.update(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_ASSET.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param() params: FileAssetParamDto,
    @Query() query: DeleteFileAssetQueryDto,
    @CurrentUser() currentUser: CurrentUserValue,
    @Req() request: Request & RequestWithId,
  ): Promise<void> {
    await this.fileAssetService.delete(params.id, query.version, {
      actorUserId: currentUser.id,
      requestId: request.requestId,
    })
  }

  private pipeFileResponse(
    response: Response,
    descriptor: FileAccessDescriptor,
    action: FileAccessAction,
    requestId?: string,
  ): void {
    Object.entries(descriptor.headers).forEach(([key, value]) => {
      response.setHeader(key, value)
    })

    descriptor.stream.once('error', (error) => {
      this.fileAssetAccessService.logStreamFailure({
        action,
        fileAssetId: descriptor.fileAsset.id,
        fileVersionId: descriptor.fileVersion.id,
        requestId,
        error,
      })
      response.destroy(error)
    })

    descriptor.stream.pipe(response)
  }
}
