import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, Req } from '@nestjs/common'
import { PackageFile } from '@prisma/client'
import type { RequestWithId } from '../../common/types/request-with-id'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import type { CurrentUser as CurrentUserValue } from '../auth/interfaces/current-user.interface'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreatePackageFileDto } from './dto/create-package-file.dto'
import { DeletePackageFileQueryDto } from './dto/delete-package-file-query.dto'
import { ListPackageFilesQueryDto } from './dto/list-package-files-query.dto'
import { PackageFileParamDto } from './dto/package-file-param.dto'
import { ReorderPackageFileDto } from './dto/reorder-package-file.dto'
import { UpdatePackageFileDto } from './dto/update-package-file.dto'
import { PackageFileService } from './package-file.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('package-files')
export class PackageFileController {
  constructor(private readonly packageFileService: PackageFileService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.PACKAGE_FILE.READ] })
  list(@Query() query: ListPackageFilesQueryDto): Promise<PaginatedResponse<PackageFile>> {
    return this.packageFileService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PACKAGE_FILE.READ] })
  findById(@Param() params: PackageFileParamDto): Promise<PackageFile> {
    return this.packageFileService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.PACKAGE_FILE.CREATE] })
  create(@Body() dto: CreatePackageFileDto, @CurrentUser() user: CurrentUserValue, @Req() request: RequestWithId): Promise<PackageFile> {
    return this.packageFileService.create(dto, { actorUserId: user.id, requestId: request.requestId })
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PACKAGE_FILE.UPDATE] })
  update(@Param() params: PackageFileParamDto, @Body() dto: UpdatePackageFileDto): Promise<PackageFile> {
    return this.packageFileService.update(params.id, dto)
  }

  @Patch(':id/sort-order')
  @RequirePermissions({ permissions: [PERMISSIONS.PACKAGE_FILE.UPDATE] })
  reorder(@Param() params: PackageFileParamDto, @Body() dto: ReorderPackageFileDto): Promise<PackageFile> {
    return this.packageFileService.reorder(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PACKAGE_FILE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: PackageFileParamDto, @Query() query: DeletePackageFileQueryDto, @CurrentUser() user: CurrentUserValue, @Req() request: RequestWithId): Promise<void> {
    await this.packageFileService.delete(params.id, query.version, { actorUserId: user.id, requestId: request.requestId })
  }
}
