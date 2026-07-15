import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common'
import { PackageFile } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreatePackageFileDto } from './dto/create-package-file.dto'
import { DeletePackageFileQueryDto } from './dto/delete-package-file-query.dto'
import { ListPackageFilesQueryDto } from './dto/list-package-files-query.dto'
import { PackageFileParamDto } from './dto/package-file-param.dto'
import { ReorderPackageFileDto } from './dto/reorder-package-file.dto'
import { UpdatePackageFileDto } from './dto/update-package-file.dto'
import { PackageFileService } from './package-file.service'

@Controller('package-files')
export class PackageFileController {
  constructor(private readonly packageFileService: PackageFileService) {}

  @Get()
  list(@Query() query: ListPackageFilesQueryDto): Promise<PaginatedResponse<PackageFile>> {
    return this.packageFileService.list(query)
  }

  @Get(':id')
  findById(@Param() params: PackageFileParamDto): Promise<PackageFile> {
    return this.packageFileService.findById(params.id)
  }

  @Post()
  create(@Body() dto: CreatePackageFileDto): Promise<PackageFile> {
    return this.packageFileService.create(dto)
  }

  @Put(':id')
  update(@Param() params: PackageFileParamDto, @Body() dto: UpdatePackageFileDto): Promise<PackageFile> {
    return this.packageFileService.update(params.id, dto)
  }

  @Patch(':id/sort-order')
  reorder(@Param() params: PackageFileParamDto, @Body() dto: ReorderPackageFileDto): Promise<PackageFile> {
    return this.packageFileService.reorder(params.id, dto)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: PackageFileParamDto, @Query() query: DeletePackageFileQueryDto): Promise<void> {
    await this.packageFileService.delete(params.id, query.version)
  }
}
