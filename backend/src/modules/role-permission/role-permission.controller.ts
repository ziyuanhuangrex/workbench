import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { BatchGrantRolePermissionsDto } from './dto/batch-grant-role-permissions.dto'
import { BatchRevokeRolePermissionsDto } from './dto/batch-revoke-role-permissions.dto'
import { CreateRolePermissionDto } from './dto/create-role-permission.dto'
import { DeleteRolePermissionQueryDto } from './dto/delete-role-permission-query.dto'
import { ListRolePermissionsQueryDto } from './dto/list-role-permissions-query.dto'
import {
  RolePermissionParamDto,
  RolePermissionPermissionParamDto,
  RolePermissionRoleParamDto,
} from './dto/role-permission-param.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { UpdateRolePermissionDto } from './dto/update-role-permission.dto'
import {
  BatchRevokeRolePermissionResult,
  BatchRolePermissionResult,
  RolePermissionService,
} from './role-permission.service'
import { RolePermissionRecord } from './role-permission.repository'

@Controller('role-permissions')
export class RolePermissionController {
  constructor(private readonly rolePermissionService: RolePermissionService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.READ] })
  list(@Query() query: ListRolePermissionsQueryDto): Promise<PaginatedResponse<RolePermissionRecord>> {
    return this.rolePermissionService.list(query)
  }

  @Get('roles/:roleId/permissions')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.READ] })
  listByRole(
    @Param() params: RolePermissionRoleParamDto,
    @Query() query: ListRolePermissionsQueryDto,
  ): Promise<PaginatedResponse<RolePermissionRecord>> {
    return this.rolePermissionService.listByRole(params.roleId, query)
  }

  @Get('permissions/:permissionId/roles')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.READ] })
  listByPermission(
    @Param() params: RolePermissionPermissionParamDto,
    @Query() query: ListRolePermissionsQueryDto,
  ): Promise<PaginatedResponse<RolePermissionRecord>> {
    return this.rolePermissionService.listByPermission(params.permissionId, query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.READ] })
  findById(@Param() params: RolePermissionParamDto): Promise<RolePermissionRecord> {
    return this.rolePermissionService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.CREATE] })
  grant(@Body() dto: CreateRolePermissionDto): Promise<RolePermissionRecord> {
    return this.rolePermissionService.grant(dto)
  }

  @Post('batch-grant')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.CREATE] })
  batchGrant(@Body() dto: BatchGrantRolePermissionsDto): Promise<BatchRolePermissionResult> {
    return this.rolePermissionService.batchGrant(dto)
  }

  @Post('batch-revoke')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.DELETE] })
  batchRevoke(@Body() dto: BatchRevokeRolePermissionsDto): Promise<BatchRevokeRolePermissionResult> {
    return this.rolePermissionService.batchRevoke(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.UPDATE] })
  update(@Param() params: RolePermissionParamDto, @Body() dto: UpdateRolePermissionDto): Promise<RolePermissionRecord> {
    return this.rolePermissionService.update(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE_PERMISSION.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(@Param() params: RolePermissionParamDto, @Query() query: DeleteRolePermissionQueryDto): Promise<void> {
    await this.rolePermissionService.revoke(params.id, query.version)
  }
}
