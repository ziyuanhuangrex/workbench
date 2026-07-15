import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateFavoriteDto } from './dto/create-favorite.dto'
import { DeleteFavoriteQueryDto } from './dto/delete-favorite-query.dto'
import { FavoriteParamDto } from './dto/favorite-param.dto'
import { FavoriteStatusQueryDto } from './dto/favorite-status-query.dto'
import { ListFavoritesQueryDto } from './dto/list-favorites-query.dto'
import { FavoriteRecord } from './favorite.repository'
import { FavoriteService, FavoriteStatusResponse } from './favorite.service'

@Controller('favorites')
export class FavoriteController {
  constructor(private readonly favoriteService: FavoriteService) {}

  @Get()
  list(@Query() query: ListFavoritesQueryDto): Promise<PaginatedResponse<FavoriteRecord>> {
    return this.favoriteService.list(query)
  }

  @Get('status')
  getStatus(@Query() query: FavoriteStatusQueryDto): Promise<FavoriteStatusResponse> {
    return this.favoriteService.getStatus(query.userKey, query.knowledgePackageId)
  }

  @Get(':id')
  findById(@Param() params: FavoriteParamDto): Promise<FavoriteRecord> {
    return this.favoriteService.findById(params.id)
  }

  @Post()
  create(@Body() dto: CreateFavoriteDto): Promise<FavoriteRecord> {
    return this.favoriteService.create(dto)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: FavoriteParamDto, @Query() query: DeleteFavoriteQueryDto): Promise<void> {
    await this.favoriteService.delete(params.id, query.version)
  }
}
