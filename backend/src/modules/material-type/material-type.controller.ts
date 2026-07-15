import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { MaterialType } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateMaterialTypeDto } from './dto/create-material-type.dto'
import { DeleteMaterialTypeQueryDto } from './dto/delete-material-type-query.dto'
import { ListMaterialTypesQueryDto } from './dto/list-material-types-query.dto'
import { MaterialTypeParamDto } from './dto/material-type-param.dto'
import { UpdateMaterialTypeDto } from './dto/update-material-type.dto'
import { MaterialTypeService } from './material-type.service'

@Controller('material-types')
export class MaterialTypeController {
  constructor(private readonly materialTypeService: MaterialTypeService) {}

  @Get()
  list(@Query() query: ListMaterialTypesQueryDto): Promise<PaginatedResponse<MaterialType>> {
    return this.materialTypeService.list(query)
  }

  @Get(':id')
  findById(@Param() params: MaterialTypeParamDto): Promise<MaterialType> {
    return this.materialTypeService.findById(params.id)
  }

  @Post()
  create(@Body() dto: CreateMaterialTypeDto): Promise<MaterialType> {
    return this.materialTypeService.create(dto)
  }

  @Put(':id')
  update(@Param() params: MaterialTypeParamDto, @Body() dto: UpdateMaterialTypeDto): Promise<MaterialType> {
    return this.materialTypeService.update(params.id, dto)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: MaterialTypeParamDto, @Query() query: DeleteMaterialTypeQueryDto): Promise<void> {
    await this.materialTypeService.delete(params.id, query.version)
  }
}
