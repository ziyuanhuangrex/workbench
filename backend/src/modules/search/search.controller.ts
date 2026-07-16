import { Controller, Get, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { SearchKnowledgePackagesQueryDto } from './dto/search-knowledge-packages-query.dto'
import { SearchKnowledgePackageResponse, SearchService } from './search.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('knowledge-packages')
  @RequirePermissions({ permissions: [PERMISSIONS.SEARCH.EXECUTE] })
  searchKnowledgePackages(
    @Query() query: SearchKnowledgePackagesQueryDto,
  ): Promise<PaginatedResponse<SearchKnowledgePackageResponse>> {
    return this.searchService.searchKnowledgePackages(query)
  }
}
