import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common'
import { Department } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateDepartmentDto } from './dto/create-department.dto'
import { DeleteDepartmentQueryDto } from './dto/delete-department-query.dto'
import { DepartmentParamDto } from './dto/department-param.dto'
import { DepartmentTreeQueryDto } from './dto/department-tree-query.dto'
import { ListDepartmentsQueryDto } from './dto/list-departments-query.dto'
import { MoveDepartmentDto } from './dto/move-department.dto'
import { UpdateDepartmentDto } from './dto/update-department.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { DepartmentService, DepartmentTreeNode } from './department.service'

@Controller('departments')
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.DEPARTMENT.READ] })
  list(@Query() query: ListDepartmentsQueryDto): Promise<PaginatedResponse<Department>> {
    return this.departmentService.list(query)
  }

  @Get('tree')
  @RequirePermissions({ permissions: [PERMISSIONS.DEPARTMENT.READ] })
  tree(@Query() query: DepartmentTreeQueryDto): Promise<DepartmentTreeNode[]> {
    return this.departmentService.tree(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.DEPARTMENT.READ] })
  findById(@Param() params: DepartmentParamDto): Promise<Department> {
    return this.departmentService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.DEPARTMENT.CREATE] })
  create(@Body() dto: CreateDepartmentDto): Promise<Department> {
    return this.departmentService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.DEPARTMENT.UPDATE] })
  update(@Param() params: DepartmentParamDto, @Body() dto: UpdateDepartmentDto): Promise<Department> {
    return this.departmentService.update(params.id, dto)
  }

  @Patch(':id/move')
  @RequirePermissions({ permissions: [PERMISSIONS.DEPARTMENT.UPDATE] })
  move(@Param() params: DepartmentParamDto, @Body() dto: MoveDepartmentDto): Promise<Department> {
    return this.departmentService.move(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.DEPARTMENT.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: DepartmentParamDto, @Query() query: DeleteDepartmentQueryDto): Promise<void> {
    await this.departmentService.delete(params.id, query.version)
  }
}
