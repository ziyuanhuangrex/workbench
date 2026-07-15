import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { FavoriteController } from './favorite.controller'
import { FavoriteRepository } from './favorite.repository'
import { FavoriteService } from './favorite.service'

@Module({
  imports: [BackendInfrastructureModule],
  controllers: [FavoriteController],
  providers: [FavoriteRepository, FavoriteService],
})
export class FavoriteModule {}
