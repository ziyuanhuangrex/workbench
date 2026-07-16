import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateUserDto } from './dto/create-user.dto'
import { DeleteUserQueryDto } from './dto/delete-user-query.dto'
import { ListUsersQueryDto } from './dto/list-users-query.dto'
import { UpdateUserDepartmentDto } from './dto/update-user-department.dto'
import { UpdateUserStatusDto } from './dto/update-user-status.dto'
import { UpdateUserDto } from './dto/update-user.dto'
import { UserParamDto } from './dto/user-param.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { UserRecord } from './user.repository'
import { UserService } from './user.service'

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.USER.READ] })
  list(@Query() query: ListUsersQueryDto): Promise<PaginatedResponse<UserRecord>> {
    return this.userService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.USER.READ] })
  findById(@Param() params: UserParamDto): Promise<UserRecord> {
    return this.userService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.USER.CREATE] })
  create(@Body() dto: CreateUserDto): Promise<UserRecord> {
    return this.userService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.USER.UPDATE] })
  update(@Param() params: UserParamDto, @Body() dto: UpdateUserDto): Promise<UserRecord> {
    return this.userService.update(params.id, dto)
  }

  @Patch(':id/department')
  @RequirePermissions({ permissions: [PERMISSIONS.USER.UPDATE] })
  updateDepartment(@Param() params: UserParamDto, @Body() dto: UpdateUserDepartmentDto): Promise<UserRecord> {
    return this.userService.updateDepartment(params.id, dto)
  }

  @Patch(':id/status')
  @RequirePermissions({ permissions: [PERMISSIONS.USER.UPDATE] })
  updateStatus(@Param() params: UserParamDto, @Body() dto: UpdateUserStatusDto): Promise<UserRecord> {
    return this.userService.updateStatus(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.USER.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: UserParamDto, @Query() query: DeleteUserQueryDto): Promise<void> {
    await this.userService.delete(params.id, query.version)
  }
}
