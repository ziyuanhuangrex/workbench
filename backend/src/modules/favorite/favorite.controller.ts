import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateFavoriteDto } from './dto/create-favorite.dto'
import { DeleteFavoriteQueryDto } from './dto/delete-favorite-query.dto'
import { FavoriteParamDto } from './dto/favorite-param.dto'
import { FavoriteStatusQueryDto } from './dto/favorite-status-query.dto'
import { ListFavoritesQueryDto } from './dto/list-favorites-query.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { FavoriteRecord } from './favorite.repository'
import { FavoriteService, FavoriteStatusResponse } from './favorite.service'

@Controller('favorites')
export class FavoriteController {
  constructor(private readonly favoriteService: FavoriteService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.READ] })
  list(@Query() query: ListFavoritesQueryDto): Promise<PaginatedResponse<FavoriteRecord>> {
    return this.favoriteService.list(query)
  }

  @Get('status')
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.READ] })
  getStatus(@Query() query: FavoriteStatusQueryDto): Promise<FavoriteStatusResponse> {
    return this.favoriteService.getStatus(query.userKey, query.knowledgePackageId)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.READ] })
  findById(@Param() params: FavoriteParamDto): Promise<FavoriteRecord> {
    return this.favoriteService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.CREATE] })
  create(@Body() dto: CreateFavoriteDto): Promise<FavoriteRecord> {
    return this.favoriteService.create(dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: FavoriteParamDto, @Query() query: DeleteFavoriteQueryDto): Promise<void> {
    await this.favoriteService.delete(params.id, query.version)
  }
}
