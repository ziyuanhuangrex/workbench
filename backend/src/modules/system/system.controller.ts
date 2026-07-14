import { Controller, Get, Query } from '@nestjs/common'
import { PaginationDemoQueryDto } from '../../common/dto/pagination-demo-query.dto'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'

interface PingResponse {
  message: 'pong'
}

@Controller('system')
export class SystemController {
  @Get('ping')
  getPing(): PingResponse {
    return {
      message: 'pong',
    }
  }

  @Get('pagination-demo')
  getPaginationDemo(@Query() query: PaginationDemoQueryDto): PaginatedResponse<never> {
    return createPaginatedResponse([], query.page, query.pageSize, 0)
  }
}
