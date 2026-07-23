import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query, Req } from '@nestjs/common'
import { KnowledgePackage } from '@prisma/client'
import type { RequestWithId } from '../../common/types/request-with-id'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import type { CurrentUser as CurrentUserValue } from '../auth/interfaces/current-user.interface'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateKnowledgePackageDto } from './dto/create-knowledge-package.dto'
import { DeleteKnowledgePackageQueryDto } from './dto/delete-knowledge-package-query.dto'
import { KnowledgePackageParamDto } from './dto/knowledge-package-param.dto'
import { ListKnowledgePackagesQueryDto } from './dto/list-knowledge-packages-query.dto'
import { UpdateKnowledgePackageDto } from './dto/update-knowledge-package.dto'
import { KnowledgePackageDetailResponse, KnowledgePackageService } from './knowledge-package.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('knowledge-packages')
export class KnowledgePackageController {
  constructor(private readonly knowledgePackageService: KnowledgePackageService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.KNOWLEDGE_PACKAGE.READ] })
  list(@Query() query: ListKnowledgePackagesQueryDto): Promise<PaginatedResponse<KnowledgePackage>> {
    return this.knowledgePackageService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.KNOWLEDGE_PACKAGE.READ] })
  findById(@Param() params: KnowledgePackageParamDto): Promise<KnowledgePackageDetailResponse> {
    return this.knowledgePackageService.findDetailById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.KNOWLEDGE_PACKAGE.CREATE] })
  create(@Body() dto: CreateKnowledgePackageDto, @CurrentUser() user: CurrentUserValue, @Req() request: RequestWithId): Promise<KnowledgePackage> {
    return this.knowledgePackageService.create(dto, { actorUserId: user.id, requestId: request.requestId })
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.KNOWLEDGE_PACKAGE.UPDATE] })
  update(@Param() params: KnowledgePackageParamDto, @Body() dto: UpdateKnowledgePackageDto, @CurrentUser() user: CurrentUserValue, @Req() request: RequestWithId): Promise<KnowledgePackage> {
    return this.knowledgePackageService.update(params.id, dto, { actorUserId: user.id, requestId: request.requestId })
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.KNOWLEDGE_PACKAGE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: KnowledgePackageParamDto, @Query() query: DeleteKnowledgePackageQueryDto, @CurrentUser() user: CurrentUserValue, @Req() request: RequestWithId): Promise<void> {
    await this.knowledgePackageService.delete(params.id, query.version, { actorUserId: user.id, requestId: request.requestId })
  }
}
