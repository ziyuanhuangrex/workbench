import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from './infrastructure/backend-infrastructure.module'
import { BusinessSceneModule } from './modules/business-scene/business-scene.module'
import { BusinessStageModule } from './modules/business-stage/business-stage.module'
import { FileAssetModule } from './modules/file-asset/file-asset.module'
import { HealthModule } from './modules/health/health.module'
import { KnowledgePackageModule } from './modules/knowledge-package/knowledge-package.module'
import { MaterialTypeModule } from './modules/material-type/material-type.module'
import { ProductModule } from './modules/product/product.module'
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
  ],
})
export class AppModule {}
