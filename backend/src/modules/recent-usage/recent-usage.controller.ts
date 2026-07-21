import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { DeleteRecentUsageQueryDto } from './dto/delete-recent-usage-query.dto'
import { ListRecentUsagesQueryDto } from './dto/list-recent-usages-query.dto'
import { RecentUsageParamDto } from './dto/recent-usage-param.dto'
import { RecordRecentUsageDto } from './dto/record-recent-usage.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import type { CurrentUser as CurrentUserValue } from '../auth/interfaces/current-user.interface'
import { RecentUsageRecord } from './recent-usage.repository'
import { RecentUsageService } from './recent-usage.service'

@Controller('recent-usages')
export class RecentUsageController {
  constructor(private readonly recentUsageService: RecentUsageService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.RECENT_USAGE.READ] })
  list(
    @Query() query: ListRecentUsagesQueryDto,
    @CurrentUser() currentUser: CurrentUserValue,
  ): Promise<PaginatedResponse<RecentUsageRecord>> {
    return this.recentUsageService.listForUser(currentUser.id, query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.RECENT_USAGE.READ] })
  findById(@Param() params: RecentUsageParamDto, @CurrentUser() currentUser: CurrentUserValue): Promise<RecentUsageRecord> {
    return this.recentUsageService.findById(params.id, currentUser.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.RECENT_USAGE.CREATE] })
  record(
    @Body() dto: RecordRecentUsageDto,
    @CurrentUser() currentUser: CurrentUserValue,
  ): Promise<RecentUsageRecord> {
    return this.recentUsageService.recordForUser(currentUser.id, dto)
  }

  @Delete()
  @RequirePermissions({ permissions: [PERMISSIONS.RECENT_USAGE.DELETE] })
  async clearByUser(@CurrentUser() currentUser: CurrentUserValue): Promise<{ deletedCount: number }> {
    return this.recentUsageService.clearByUser(currentUser.id)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.RECENT_USAGE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: RecentUsageParamDto, @Query() query: DeleteRecentUsageQueryDto, @CurrentUser() currentUser: CurrentUserValue): Promise<void> {
    await this.recentUsageService.delete(params.id, query.version, currentUser.id)
  }
}
