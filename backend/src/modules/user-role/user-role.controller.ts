import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { BatchAssignUserRolesDto } from './dto/batch-assign-user-roles.dto'
import { BatchRevokeUserRolesDto } from './dto/batch-revoke-user-roles.dto'
import { CreateUserRoleDto } from './dto/create-user-role.dto'
import { DeleteUserRoleQueryDto } from './dto/delete-user-role-query.dto'
import { ListUserRolesQueryDto } from './dto/list-user-roles-query.dto'
import {
  UserRoleParamDto,
  UserRoleRoleParamDto,
  UserRoleUserParamDto,
} from './dto/user-role-param.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { UpdateUserRoleDto } from './dto/update-user-role.dto'
import {
  BatchRevokeUserRoleResult,
  BatchUserRoleResult,
  CurrentRoleUsersResult,
  CurrentUserRolesResult,
  UserRoleService,
  UserRoleView,
} from './user-role.service'

@Controller('user-roles')
export class UserRoleController {
  constructor(private readonly userRoleService: UserRoleService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.READ] })
  list(@Query() query: ListUserRolesQueryDto): Promise<PaginatedResponse<UserRoleView>> {
    return this.userRoleService.list(query)
  }

  @Get('users/:userId/roles')
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.READ] })
  findCurrentRolesByUserId(@Param() params: UserRoleUserParamDto): Promise<CurrentUserRolesResult> {
    return this.userRoleService.findCurrentRolesByUserId(params.userId)
  }

  @Get('roles/:roleId/users')
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.READ] })
  findCurrentUsersByRoleId(@Param() params: UserRoleRoleParamDto): Promise<CurrentRoleUsersResult> {
    return this.userRoleService.findCurrentUsersByRoleId(params.roleId)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.READ] })
  findById(@Param() params: UserRoleParamDto): Promise<UserRoleView> {
    return this.userRoleService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.CREATE] })
  assign(@Body() dto: CreateUserRoleDto): Promise<UserRoleView> {
    return this.userRoleService.assign(dto)
  }

  @Post('batch-assign')
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.CREATE] })
  batchAssign(@Body() dto: BatchAssignUserRolesDto): Promise<BatchUserRoleResult> {
    return this.userRoleService.batchAssign(dto)
  }

  @Post('batch-revoke')
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.DELETE] })
  batchRevoke(@Body() dto: BatchRevokeUserRolesDto): Promise<BatchRevokeUserRoleResult> {
    return this.userRoleService.batchRevoke(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.UPDATE] })
  update(@Param() params: UserRoleParamDto, @Body() dto: UpdateUserRoleDto): Promise<UserRoleView> {
    return this.userRoleService.update(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.USER_ROLE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(@Param() params: UserRoleParamDto, @Query() query: DeleteUserRoleQueryDto): Promise<void> {
    await this.userRoleService.revoke(params.id, query.version)
  }
}
