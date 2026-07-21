import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateFavoriteDto } from './dto/create-favorite.dto'
import { DeleteFavoriteQueryDto } from './dto/delete-favorite-query.dto'
import { FavoriteParamDto } from './dto/favorite-param.dto'
import { FavoriteStatusQueryDto } from './dto/favorite-status-query.dto'
import { ListFavoritesQueryDto } from './dto/list-favorites-query.dto'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import type { CurrentUser as CurrentUserValue } from '../auth/interfaces/current-user.interface'
import { FavoriteRecord } from './favorite.repository'
import { FavoriteService, FavoriteStatusResponse } from './favorite.service'

@Controller('favorites')
export class FavoriteController {
  constructor(private readonly favoriteService: FavoriteService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.READ] })
  list(
    @Query() query: ListFavoritesQueryDto,
    @CurrentUser() currentUser: CurrentUserValue,
  ): Promise<PaginatedResponse<FavoriteRecord>> {
    return this.favoriteService.listForUser(currentUser.id, query)
  }

  @Get('status')
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.READ] })
  getStatus(
    @Query() query: FavoriteStatusQueryDto,
    @CurrentUser() currentUser: CurrentUserValue,
  ): Promise<FavoriteStatusResponse> {
    return this.favoriteService.getStatus(currentUser.id, query.knowledgePackageId)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.READ] })
  findById(@Param() params: FavoriteParamDto, @CurrentUser() currentUser: CurrentUserValue): Promise<FavoriteRecord> {
    return this.favoriteService.findById(params.id, currentUser.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.CREATE] })
  create(
    @Body() dto: CreateFavoriteDto,
    @CurrentUser() currentUser: CurrentUserValue,
  ): Promise<FavoriteRecord> {
    return this.favoriteService.createForUser(currentUser.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.FAVORITE.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: FavoriteParamDto, @Query() query: DeleteFavoriteQueryDto, @CurrentUser() currentUser: CurrentUserValue): Promise<void> {
    await this.favoriteService.delete(params.id, query.version, currentUser.id)
  }
}
