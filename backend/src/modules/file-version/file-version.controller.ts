import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateFileVersionDto } from './dto/create-file-version.dto'
import { DeleteFileVersionQueryDto } from './dto/delete-file-version-query.dto'
import { FileVersionParamDto } from './dto/file-version-param.dto'
import { ListFileVersionsQueryDto } from './dto/list-file-versions-query.dto'
import { SetCurrentFileVersionDto } from './dto/set-current-file-version.dto'
import { UpdateFileVersionDto } from './dto/update-file-version.dto'
import { FileVersionResponse, FileVersionService } from './file-version.service'

@Controller('file-versions')
export class FileVersionController {
  constructor(private readonly fileVersionService: FileVersionService) {}

  @Get()
  list(@Query() query: ListFileVersionsQueryDto): Promise<PaginatedResponse<FileVersionResponse>> {
    return this.fileVersionService.list(query)
  }

  @Get(':id')
  findById(@Param() params: FileVersionParamDto): Promise<FileVersionResponse> {
    return this.fileVersionService.findById(params.id)
  }

  @Post()
  create(@Body() dto: CreateFileVersionDto): Promise<FileVersionResponse> {
    return this.fileVersionService.create(dto)
  }

  @Put(':id')
  update(@Param() params: FileVersionParamDto, @Body() dto: UpdateFileVersionDto): Promise<FileVersionResponse> {
    return this.fileVersionService.update(params.id, dto)
  }

  @Patch(':id/current')
  setCurrent(
    @Param() params: FileVersionParamDto,
    @Body() dto: SetCurrentFileVersionDto,
  ): Promise<FileVersionResponse> {
    return this.fileVersionService.setCurrent(params.id, dto.version)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: FileVersionParamDto, @Query() query: DeleteFileVersionQueryDto): Promise<void> {
    await this.fileVersionService.delete(params.id, query.version)
  }
}
