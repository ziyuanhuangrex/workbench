import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { FileAsset } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateFileAssetDto } from './dto/create-file-asset.dto'
import { DeleteFileAssetQueryDto } from './dto/delete-file-asset-query.dto'
import { FileAssetParamDto } from './dto/file-asset-param.dto'
import { ListFileAssetsQueryDto } from './dto/list-file-assets-query.dto'
import { UpdateFileAssetDto } from './dto/update-file-asset.dto'
import { FileAssetService } from './file-asset.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('file-assets')
export class FileAssetController {
  constructor(private readonly fileAssetService: FileAssetService) {}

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
  async delete(@Param() params: FileAssetParamDto, @Query() query: DeleteFileAssetQueryDto): Promise<void> {
    await this.fileAssetService.delete(params.id, query.version)
  }
}
