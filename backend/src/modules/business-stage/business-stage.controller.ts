import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { BusinessStage } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { BusinessStageService } from './business-stage.service'
import { BusinessStageParamDto } from './dto/business-stage-param.dto'
import { CreateBusinessStageDto } from './dto/create-business-stage.dto'
import { DeleteBusinessStageQueryDto } from './dto/delete-business-stage-query.dto'
import { ListBusinessStagesQueryDto } from './dto/list-business-stages-query.dto'
import { UpdateBusinessStageDto } from './dto/update-business-stage.dto'

@Controller('business-stages')
export class BusinessStageController {
  constructor(private readonly businessStageService: BusinessStageService) {}

  @Get()
  list(@Query() query: ListBusinessStagesQueryDto): Promise<PaginatedResponse<BusinessStage>> {
    return this.businessStageService.list(query)
  }

  @Get(':id')
  findById(@Param() params: BusinessStageParamDto): Promise<BusinessStage> {
    return this.businessStageService.findById(params.id)
  }

  @Post()
  create(@Body() dto: CreateBusinessStageDto): Promise<BusinessStage> {
    return this.businessStageService.create(dto)
  }

  @Put(':id')
  update(@Param() params: BusinessStageParamDto, @Body() dto: UpdateBusinessStageDto): Promise<BusinessStage> {
    return this.businessStageService.update(params.id, dto)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: BusinessStageParamDto, @Query() query: DeleteBusinessStageQueryDto): Promise<void> {
    await this.businessStageService.delete(params.id, query.version)
  }
}
