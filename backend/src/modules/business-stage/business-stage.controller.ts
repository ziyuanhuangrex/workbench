import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { BusinessStage } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { BusinessStageService } from './business-stage.service'
import { BusinessStageParamDto } from './dto/business-stage-param.dto'
import { CreateBusinessStageDto } from './dto/create-business-stage.dto'
import { DeleteBusinessStageQueryDto } from './dto/delete-business-stage-query.dto'
import { ListBusinessStagesQueryDto } from './dto/list-business-stages-query.dto'
import { UpdateBusinessStageDto } from './dto/update-business-stage.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('business-stages')
export class BusinessStageController {
  constructor(private readonly businessStageService: BusinessStageService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_STAGE.READ] })
  list(@Query() query: ListBusinessStagesQueryDto): Promise<PaginatedResponse<BusinessStage>> {
    return this.businessStageService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_STAGE.READ] })
  findById(@Param() params: BusinessStageParamDto): Promise<BusinessStage> {
    return this.businessStageService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_STAGE.CREATE] })
  create(@Body() dto: CreateBusinessStageDto): Promise<BusinessStage> {
    return this.businessStageService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_STAGE.UPDATE] })
  update(@Param() params: BusinessStageParamDto, @Body() dto: UpdateBusinessStageDto): Promise<BusinessStage> {
    return this.businessStageService.update(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.BUSINESS_STAGE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: BusinessStageParamDto, @Query() query: DeleteBusinessStageQueryDto): Promise<void> {
    await this.businessStageService.delete(params.id, query.version)
  }
}
