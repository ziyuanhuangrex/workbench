import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from './infrastructure/backend-infrastructure.module'
import { AuthModule } from './modules/auth/auth.module'
import { AuthorizationModule } from './modules/authorization/authorization.module'
import { BusinessSceneModule } from './modules/business-scene/business-scene.module'
import { BusinessStageModule } from './modules/business-stage/business-stage.module'
import { DepartmentModule } from './modules/department/department.module'
import { FileAssetModule } from './modules/file-asset/file-asset.module'
import { FavoriteModule } from './modules/favorite/favorite.module'
import { FileVersionModule } from './modules/file-version/file-version.module'
import { FileUploadModule } from './modules/file-upload/file-upload.module'
import { HealthModule } from './modules/health/health.module'
import { KnowledgePackageModule } from './modules/knowledge-package/knowledge-package.module'
import { DemoDataModule } from './modules/demo-data/demo-data.module'
import { MaterialTypeModule } from './modules/material-type/material-type.module'
import { OperationAuditModule } from './modules/operation-audit/operation-audit.module'
import { PackageFileModule } from './modules/package-file/package-file.module'
import { PermissionModule } from './modules/permission/permission.module'
import { ProductModule } from './modules/product/product.module'
import { RecentUsageModule } from './modules/recent-usage/recent-usage.module'
import { RolePermissionModule } from './modules/role-permission/role-permission.module'
import { RoleModule } from './modules/role/role.module'
import { SearchModule } from './modules/search/search.module'
import { SystemModule } from './modules/system/system.module'
import { UserModule } from './modules/user/user.module'
import { UserRoleModule } from './modules/user-role/user-role.module'

@Module({
  imports: [
    BackendInfrastructureModule,
    AuthModule,
    AuthorizationModule,
    HealthModule,
    SystemModule,
    BusinessSceneModule,
    ProductModule,
    BusinessStageModule,
    MaterialTypeModule,
    OperationAuditModule,
    KnowledgePackageModule,
    DemoDataModule,
    FileAssetModule,
    FileUploadModule,
    FavoriteModule,
    FileVersionModule,
    PackageFileModule,
    SearchModule,
    RecentUsageModule,
    DepartmentModule,
    RoleModule,
    PermissionModule,
    RolePermissionModule,
    UserModule,
    UserRoleModule,
  ],
})
export class AppModule {}
