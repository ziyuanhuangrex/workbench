import { Controller, Get, Query, Req, Res } from '@nestjs/common'
import type { Response } from 'express'
import { PaginatedResponse } from '../../common/response/pagination'
import type { RequestWithId } from '../../common/types/request-with-id'
import { buildContentDisposition } from '../file-asset/utils/content-disposition.util'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import type { CurrentUser as CurrentUserValue } from '../auth/interfaces/current-user.interface'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { ListOperationAuditsQueryDto } from './dto/list-operation-audits-query.dto'
import { OperationAuditFiltersQueryDto } from './dto/operation-audit-filters-query.dto'
import { OperationAuditRecord } from './operation-audit.repository'
import { OperationAuditService } from './operation-audit.service'

@Controller('operation-audits')
export class OperationAuditController {
  constructor(private readonly service: OperationAuditService) {}

  @Get('export')
  @RequirePermissions({ permissions: [PERMISSIONS.OPERATION_AUDIT.READ] })
  async exportCsv(
    @Query() query: OperationAuditFiltersQueryDto,
    @CurrentUser() user: CurrentUserValue,
    @Req() request: RequestWithId,
    @Res() response: Response,
  ): Promise<void> {
    const exported = await this.service.exportCsv(query, { actorUserId: user.id, requestId: request.requestId })
    response.setHeader('Content-Type', 'text/csv; charset=utf-8')
    response.setHeader('Content-Disposition', buildContentDisposition('attachment', exported.filename))
    response.setHeader('X-Export-Count', String(exported.exportedCount))
    response.setHeader('X-Export-Truncated', String(exported.truncated))
    response.send(exported.content)
  }

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.OPERATION_AUDIT.READ] })
  list(@Query() query: ListOperationAuditsQueryDto): Promise<PaginatedResponse<OperationAuditRecord>> {
    return this.service.list(query)
  }
}
