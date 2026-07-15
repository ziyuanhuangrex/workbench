import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from './infrastructure/backend-infrastructure.module'
import { BusinessSceneModule } from './modules/business-scene/business-scene.module'
import { BusinessStageModule } from './modules/business-stage/business-stage.module'
import { FileAssetModule } from './modules/file-asset/file-asset.module'
import { FavoriteModule } from './modules/favorite/favorite.module'
import { FileVersionModule } from './modules/file-version/file-version.module'
import { HealthModule } from './modules/health/health.module'
import { KnowledgePackageModule } from './modules/knowledge-package/knowledge-package.module'
import { MaterialTypeModule } from './modules/material-type/material-type.module'
import { PackageFileModule } from './modules/package-file/package-file.module'
import { ProductModule } from './modules/product/product.module'
import { SearchModule } from './modules/search/search.module'
import { SystemModule } from './modules/system/system.module'

@Module({
  imports: [
    BackendInfrastructureModule,
    HealthModule,
    SystemModule,
    BusinessSceneModule,
    ProductModule,
    BusinessStageModule,
    MaterialTypeModule,
    KnowledgePackageModule,
    FileAssetModule,
    FavoriteModule,
    FileVersionModule,
    PackageFileModule,
    SearchModule,
  ],
})
export class AppModule {}
