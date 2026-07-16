import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { BusinessScene } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { BusinessSceneService } from './business-scene.service'
import { BusinessSceneParamDto } from './dto/business-scene-param.dto'
import { CreateBusinessSceneDto } from './dto/create-business-scene.dto'
import { ListBusinessScenesQueryDto } from './dto/list-business-scenes-query.dto'
import { UpdateBusinessSceneDto } from './dto/update-business-scene.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('business-scenes')
export class BusinessSceneController {
  constructor(private readonly businessSceneService: BusinessSceneService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_SCENE.READ] })
  list(@Query() query: ListBusinessScenesQueryDto): Promise<PaginatedResponse<BusinessScene>> {
    return this.businessSceneService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_SCENE.READ] })
  findById(@Param() params: BusinessSceneParamDto): Promise<BusinessScene> {
    return this.businessSceneService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_SCENE.CREATE] })
  create(@Body() dto: CreateBusinessSceneDto): Promise<BusinessScene> {
    return this.businessSceneService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_SCENE.UPDATE] })
  update(@Param() params: BusinessSceneParamDto, @Body() dto: UpdateBusinessSceneDto): Promise<BusinessScene> {
    return this.businessSceneService.update(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_SCENE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: BusinessSceneParamDto): Promise<void> {
    await this.businessSceneService.delete(params.id)
  }
}
