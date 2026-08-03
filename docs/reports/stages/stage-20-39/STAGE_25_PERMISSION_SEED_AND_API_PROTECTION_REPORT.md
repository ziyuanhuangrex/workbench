# Stage 25 Permission Seed and API Protection Report

## 1. 本阶段目标

本阶段完成权限目录、权限 seed、基础角色 seed、开发测试用户 seed，并将核心业务 Controller 从 Public 状态迁移到 Authentication + PermissionGuard 保护。

本阶段未实现真实百度 SSO、JWT、Session、Cookie 登录、前端登录页、部门数据范围权限、Redis 权限缓存或 Favorite / RecentUsage userKey 迁移。

## 2. 权限目录设计

权限 code 统一采用：

```text
resource:action
```

单一事实来源：

```text
backend/src/modules/authorization/permission-catalog.ts
```

`backend/src/modules/authorization/authorization.constants.ts` 继续导出 `PERMISSIONS`，以保持既有导入方式。

## 3. 权限 code 规范

- 小写英文。
- resource 使用 kebab-case。
- action 使用 read / create / update / delete / execute。
- 不使用 `*` 或 `*:*`。
- 不使用数据库 UUID。
- 不在 Controller 内动态拼接权限 code。

## 4. 权限总数量

当前权限总数：63。

包含：

- 组织与权限管理：24
- 业务配置数据：16
- 知识资产：16
- 用户行为类：6
- 搜索：1

## 5. 新增或更新的 Permission

Seed 会通过 `code` 幂等 upsert 以下权限：

- department:read/create/update/delete
- role:read/create/update/delete
- permission:read/create/update/delete
- role-permission:read/create/update/delete
- user:read/create/update/delete
- user-role:read/create/update/delete
- business-scene:read/create/update/delete
- business-stage:read/create/update/delete
- product:read/create/update/delete
- material-type:read/create/update/delete
- knowledge-package:read/create/update/delete
- file-asset:read/create/update/delete
- file-version:read/create/update/delete
- package-file:read/create/update/delete
- favorite:read/create/delete
- recent-usage:read/create/delete
- search:execute

## 6. 基础角色

Seed 定义 3 个系统角色：

- `system-admin`：拥有当前阶段全部 63 个权限，通过显式 RolePermission 关系授权，不使用通配符。
- `knowledge-admin`：拥有业务配置、知识资产、搜索、收藏、最近使用相关权限，不拥有用户、角色、权限、角色权限、用户角色管理权限。
- `knowledge-user`：拥有业务配置和知识资产只读权限、搜索权限、收藏和最近使用权限，不拥有管理类 create/update/delete 权限。

## 7. 每个角色的权限范围

### system-admin

拥有全部权限。

### knowledge-admin

拥有：

- BusinessScene 全部 CRUD
- BusinessStage 全部 CRUD
- Product 全部 CRUD
- MaterialType 全部 CRUD
- KnowledgePackage 全部 CRUD
- FileAsset 全部 CRUD
- FileVersion 全部 CRUD
- PackageFile 全部 CRUD
- Search execute
- Favorite read/create/delete
- RecentUsage read/create/delete

不拥有：

- Department 管理
- User 管理
- Role 管理
- Permission 管理
- RolePermission 管理
- UserRole 管理

### knowledge-user

拥有：

- BusinessScene read
- BusinessStage read
- Product read
- MaterialType read
- KnowledgePackage read
- FileAsset read
- FileVersion read
- PackageFile read
- Search execute
- Favorite read/create/delete
- RecentUsage read/create/delete

## 8. 开发测试用户

Seed 定义：

- `dev-system-admin`：ACTIVE，绑定 system-admin。
- `dev-knowledge-admin`：ACTIVE，绑定 knowledge-admin。
- `dev-knowledge-user`：ACTIVE，绑定 knowledge-user。
- `dev-no-permission`：ACTIVE，不绑定角色。
- `dev-disabled-user`：DISABLED，不绑定角色。
- `dev-locked-user`：LOCKED，不绑定角色。

这些用户不包含密码、Token、Cookie、SSO 票据或真实员工信息。

## 9. UserRole 绑定关系

Seed 会建立：

- `dev-system-admin` -> `system-admin`
- `dev-knowledge-admin` -> `knowledge-admin`
- `dev-knowledge-user` -> `knowledge-user`

`dev-no-permission` 不绑定角色。

## 10. Seed 幂等策略

已新增：

```text
backend/prisma/seed.ts
```

策略：

- Permission 通过 `code` upsert。
- Role 通过 `code` upsert。
- User 通过 `username` upsert。
- RolePermission 通过 roleId + permissionId 查找已有有效或软删除关系，有效关系保持不动，软删除关系恢复，否则创建。
- UserRole 通过 userId + roleId 查找已有有效或软删除关系，有效关系保持不动，软删除关系恢复，否则创建。
- 不使用 `deleteMany`。
- 不清空任何表。
- 不删除手工新增的权限、角色、授权或用户。
- 不依赖固定 UUID。

## 11. Permission upsert 策略

`permission.upsert({ where: { code } })`。

更新字段：

- name
- description
- module
- action
- scope
- permissionType
- isSystem
- isEnabled
- sortOrder
- deletedAt

## 12. Role upsert 策略

`role.upsert({ where: { code } })`。

更新字段：

- name
- description
- roleType
- isSystem
- isEnabled
- sortOrder
- deletedAt

## 13. RolePermission upsert 或恢复策略

通过 roleId + permissionId 查询最新关系：

- 有效关系：保持不动。
- 软删除关系：恢复，`deletedAt=null`，`version+1`。
- 不存在：创建。

## 14. User upsert 策略

`user.upsert({ where: { username } })`。

更新字段：

- displayName
- userType
- status
- isSystem
- deletedAt

不写入密码或真实身份凭证。

## 15. UserRole upsert 或恢复策略

通过 userId + roleId 查询最新关系：

- 有效关系：保持不动。
- 软删除关系：恢复，`deletedAt=null`，`version+1`。
- 不存在：创建。

## 16. 哪些 Controller 移除了 Public

以下 Controller 已移除 `@Public()`：

- BusinessSceneController
- BusinessStageController
- ProductController
- MaterialTypeController
- KnowledgePackageController
- FileAssetController
- FileVersionController
- PackageFileController
- SearchController
- FavoriteController
- RecentUsageController
- DepartmentController
- RoleController
- UserController
- UserRoleController

PermissionController 与 RolePermissionController 已在 Stage 24 接入权限，本阶段保留并纳入矩阵。

## 17. 每个 Controller 接入的权限

- GET/list/detail/tree/status：对应资源 `read`。
- POST/create/assign/grant/record：对应资源 `create`。
- PUT/PATCH/update/move/reorder/set-current：对应资源 `update`。
- DELETE/revoke/clear：对应资源 `delete`。
- SearchController：`search:execute`。

## 18. 仍保持 Public 的接口

- `GET /health`
- `GET /api/v1/system/ping`
- `GET /api/v1/system/pagination-demo`

## 19. `/auth/me` 当前行为

`GET /api/v1/auth/me`：

- 需要认证。
- 不需要额外业务权限。
- 不返回 roles。
- 不返回 permissions。
- 不返回 token。

## 20. Search 权限行为

SearchController 使用：

```text
search:execute
```

未使用 `search:read`。

## 21. Favorite / RecentUsage 当前限制

本阶段只增加认证与权限保护。

未迁移：

- `userKey`
- 数据模型
- 请求参数结构
- Repository 查询方式
- 前端调用方式

该迁移需要后续独立阶段完成。

## 22. 是否修改前端

否。

## 23. 前端兼容性影响

核心业务接口从 Public 改为需要认证与权限。

当前前端尚未统一携带 `x-dev-user`，因此直接调用受保护业务接口会收到 401。

## 24. 创建文件列表

- `backend/prisma/seed.ts`
- `backend/src/modules/authorization/permission-catalog.ts`
- `backend/src/modules/authorization/role-permission-matrix.ts`
- `backend/src/modules/authorization/permission-catalog.spec.ts`
- `backend/src/modules/authorization/role-permission-matrix.spec.ts`
- `backend/src/modules/authorization/controller-permission-metadata.spec.ts`
- `docs/backend/PERMISSION_CATALOG.md`
- `docs/backend/AUTHORIZATION_DEVELOPMENT_GUIDE.md`
- `docs/reports/stages/stage-20-39/STAGE_25_PERMISSION_SEED_AND_API_PROTECTION_REPORT.md`

## 25. 修改文件列表

- `backend/package.json`
- `backend/src/modules/authorization/authorization.constants.ts`
- `backend/src/modules/business-scene/business-scene.controller.ts`
- `backend/src/modules/business-stage/business-stage.controller.ts`
- `backend/src/modules/product/product.controller.ts`
- `backend/src/modules/material-type/material-type.controller.ts`
- `backend/src/modules/knowledge-package/knowledge-package.controller.ts`
- `backend/src/modules/file-asset/file-asset.controller.ts`
- `backend/src/modules/file-version/file-version.controller.ts`
- `backend/src/modules/package-file/package-file.controller.ts`
- `backend/src/modules/search/search.controller.ts`
- `backend/src/modules/favorite/favorite.controller.ts`
- `backend/src/modules/recent-usage/recent-usage.controller.ts`
- `backend/src/modules/department/department.controller.ts`
- `backend/src/modules/role/role.controller.ts`
- `backend/src/modules/user/user.controller.ts`
- `backend/src/modules/user-role/user-role.controller.ts`
- `backend/test/auth.e2e-spec.ts`
- `backend/test/permission-guard.e2e-spec.ts`

## 26. 新增依赖

无。

## 27. 是否修改 Prisma Model

否。

## 28. 是否创建 Migration

否。

## 29. 是否修改 seed

是。此前项目没有 `backend/prisma/seed.ts`，本阶段新增 seed 入口，并在 `backend/package.json` 中新增 `db:seed` 脚本和 Prisma seed 配置。

## 30. 第一次 db:seed 结果

执行命令：

```bash
cd backend
pnpm db:seed
```

结果：未通过。

原因：

```text
Environment variable not found: DATABASE_URL
```

当前本机没有提交或配置真实 `.env`，因此 Prisma 无法连接数据库执行 seed。

## 31. 第二次 db:seed 结果

由于第一次 seed 在缺少 `DATABASE_URL` 时已失败，第二次 seed 未进入数据库执行阶段。

## 32. 幂等性验证结果

代码层面已实现幂等策略，并通过单元测试验证权限目录、角色矩阵、Controller 元数据不漂移。

数据库级连续 seed 幂等性尚未完成实跑，阻塞原因是本机缺少 `DATABASE_URL`。

## 33. db:generate 结果

通过。

## 34. build 结果

通过。

## 35. typecheck 结果

通过。

## 36. lint 结果

通过。

## 37. unit test 结果

通过。

```text
Test Suites: 34 passed, 34 total
Tests: 305 passed, 305 total
```

## 38. e2e 结果

未通过，原因仍为当前 Codex 沙箱端口监听限制：

```text
listen EPERM: operation not permitted 0.0.0.0
```

测试文件已保留，未 skip，未删除。

## 39. 前端构建结果

通过。

```text
vite build completed
```

## 40. 是否实现真实百度 SSO

否。

## 41. 是否实现 JWT / Session

否。

## 42. 是否实现数据范围权限

否。

## 43. 是否迁移 Favorite / RecentUsage userKey

否。

## 44. 当前阻塞项

- 本机缺少 `DATABASE_URL`，无法实际执行 `pnpm db:seed` 并完成数据库级幂等验证。
- 当前沙箱无法运行 e2e HTTP 监听，仍报 `listen EPERM`。
- 前端尚未适配开发认证 Header。

## 45. 当前技术债务

- Favorite / RecentUsage 仍使用请求中的 `userKey`。
- 未实现数据范围权限。
- 未启用权限缓存。
- 未实现真实百度 SSO。
- `package.json#prisma` seed 配置收到 Prisma 7 弃用提醒，后续可迁移到 `prisma.config.ts`。

## 46. 下一阶段建议

1. 在本地或 CI 提供测试数据库 `DATABASE_URL` 后执行两次 `pnpm db:seed`，完成数据库级幂等验收。
2. 在可监听端口的环境运行 e2e 测试。
3. 后续独立阶段处理前端开发认证 Header 或真实认证接入。
4. 后续独立阶段迁移 Favorite / RecentUsage 到 CurrentUser。

## 47. Stage 25 验收结论

Stage 25 代码层改造、Controller 权限接入、权限目录、角色矩阵、开发用户 seed 逻辑、build、typecheck、lint、unit test、前端构建均已完成。

但数据库级 seed 连续执行验收因缺少 `DATABASE_URL` 尚未通过；e2e 因沙箱 `listen EPERM` 尚未通过。

因此当前结论为：

```text
Stage 25 代码验收通过，运行环境级 seed/e2e 验收待具备 DATABASE_URL 和可监听端口环境后复验。
```
