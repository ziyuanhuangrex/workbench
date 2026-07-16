import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { Permission } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreatePermissionDto } from './dto/create-permission.dto'
import { DeletePermissionQueryDto } from './dto/delete-permission-query.dto'
import { ListPermissionsQueryDto } from './dto/list-permissions-query.dto'
import { PermissionParamDto } from './dto/permission-param.dto'
import { UpdatePermissionDto } from './dto/update-permission.dto'
import { PermissionService } from './permission.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('permissions')
export class PermissionController {
  constructor(private readonly permissionService: PermissionService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.PERMISSION.READ] })
  list(@Query() query: ListPermissionsQueryDto): Promise<PaginatedResponse<Permission>> {
    return this.permissionService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PERMISSION.READ] })
  findById(@Param() params: PermissionParamDto): Promise<Permission> {
    return this.permissionService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.PERMISSION.CREATE] })
  create(@Body() dto: CreatePermissionDto): Promise<Permission> {
    return this.permissionService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PERMISSION.UPDATE] })
  update(@Param() params: PermissionParamDto, @Body() dto: UpdatePermissionDto): Promise<Permission> {
    return this.permissionService.update(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PERMISSION.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: PermissionParamDto, @Query() query: DeletePermissionQueryDto): Promise<void> {
    await this.permissionService.delete(params.id, query.version)
  }
}
