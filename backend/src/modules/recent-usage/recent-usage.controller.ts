import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { ClearRecentUsagesQueryDto } from './dto/clear-recent-usages-query.dto'
import { DeleteRecentUsageQueryDto } from './dto/delete-recent-usage-query.dto'
import { ListRecentUsagesQueryDto } from './dto/list-recent-usages-query.dto'
import { RecentUsageParamDto } from './dto/recent-usage-param.dto'
import { RecordRecentUsageDto } from './dto/record-recent-usage.dto'
import { RecentUsageRecord } from './recent-usage.repository'
import { RecentUsageService } from './recent-usage.service'

@Controller('recent-usages')
export class RecentUsageController {
  constructor(private readonly recentUsageService: RecentUsageService) {}

  @Get()
  list(@Query() query: ListRecentUsagesQueryDto): Promise<PaginatedResponse<RecentUsageRecord>> {
    return this.recentUsageService.list(query)
  }

  @Get(':id')
  findById(@Param() params: RecentUsageParamDto): Promise<RecentUsageRecord> {
    return this.recentUsageService.findById(params.id)
  }

  @Post()
  record(@Body() dto: RecordRecentUsageDto): Promise<RecentUsageRecord> {
    return this.recentUsageService.record(dto)
  }

  @Delete()
  async clearByUser(@Query() query: ClearRecentUsagesQueryDto): Promise<{ deletedCount: number }> {
    return this.recentUsageService.clearByUser(query.userKey)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: RecentUsageParamDto, @Query() query: DeleteRecentUsageQueryDto): Promise<void> {
    await this.recentUsageService.delete(params.id, query.version)
  }
}
