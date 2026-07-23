import { Controller, Post, Req } from '@nestjs/common'
import type { RequestWithId } from '../../common/types/request-with-id'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import type { CurrentUser as CurrentUserValue } from '../auth/interfaces/current-user.interface'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { DemoDataService, DemoKnowledgePackageResetResult } from './demo-data.service'

@Controller('demo-data')
export class DemoDataController {
  constructor(private readonly service: DemoDataService) {}

  @Post('knowledge-packages/reset')
  @RequirePermissions({ permissions: [PERMISSIONS.KNOWLEDGE_PACKAGE.UPDATE, PERMISSIONS.KNOWLEDGE_PACKAGE.DELETE] })
  resetKnowledgePackages(@CurrentUser() user: CurrentUserValue, @Req() request: RequestWithId): Promise<DemoKnowledgePackageResetResult> {
    return this.service.resetKnowledgePackages({ actorUserId: user.id, requestId: request.requestId })
  }
}
