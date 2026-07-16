import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateFileVersionDto } from './dto/create-file-version.dto'
import { DeleteFileVersionQueryDto } from './dto/delete-file-version-query.dto'
import { FileVersionParamDto } from './dto/file-version-param.dto'
import { ListFileVersionsQueryDto } from './dto/list-file-versions-query.dto'
import { SetCurrentFileVersionDto } from './dto/set-current-file-version.dto'
import { UpdateFileVersionDto } from './dto/update-file-version.dto'
import { FileVersionResponse, FileVersionService } from './file-version.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('file-versions')
export class FileVersionController {
  constructor(private readonly fileVersionService: FileVersionService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_VERSION.READ] })
  list(@Query() query: ListFileVersionsQueryDto): Promise<PaginatedResponse<FileVersionResponse>> {
    return this.fileVersionService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_VERSION.READ] })
  findById(@Param() params: FileVersionParamDto): Promise<FileVersionResponse> {
    return this.fileVersionService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_VERSION.CREATE] })
  create(@Body() dto: CreateFileVersionDto): Promise<FileVersionResponse> {
    return this.fileVersionService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_VERSION.UPDATE] })
  update(@Param() params: FileVersionParamDto, @Body() dto: UpdateFileVersionDto): Promise<FileVersionResponse> {
    return this.fileVersionService.update(params.id, dto)
  }

  @Patch(':id/current')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_VERSION.UPDATE] })
  setCurrent(
    @Param() params: FileVersionParamDto,
    @Body() dto: SetCurrentFileVersionDto,
  ): Promise<FileVersionResponse> {
    return this.fileVersionService.setCurrent(params.id, dto.version)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FILE_VERSION.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: FileVersionParamDto, @Query() query: DeleteFileVersionQueryDto): Promise<void> {
    await this.fileVersionService.delete(params.id, query.version)
  }
}
