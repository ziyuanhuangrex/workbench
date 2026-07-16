import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { Role } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateRoleDto } from './dto/create-role.dto'
import { DeleteRoleQueryDto } from './dto/delete-role-query.dto'
import { ListRolesQueryDto } from './dto/list-roles-query.dto'
import { RoleParamDto } from './dto/role-param.dto'
import { UpdateRoleDto } from './dto/update-role.dto'
import { RoleService } from './role.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE.READ] })
  list(@Query() query: ListRolesQueryDto): Promise<PaginatedResponse<Role>> {
    return this.roleService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE.READ] })
  findById(@Param() params: RoleParamDto): Promise<Role> {
    return this.roleService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE.CREATE] })
  create(@Body() dto: CreateRoleDto): Promise<Role> {
    return this.roleService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE.UPDATE] })
  update(@Param() params: RoleParamDto, @Body() dto: UpdateRoleDto): Promise<Role> {
    return this.roleService.update(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.ROLE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: RoleParamDto, @Query() query: DeleteRoleQueryDto): Promise<void> {
    await this.roleService.delete(params.id, query.version)
  }
}
