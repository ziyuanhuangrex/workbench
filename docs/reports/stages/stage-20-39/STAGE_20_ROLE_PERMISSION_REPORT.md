# Stage 20 Role Permission Module Report

## 1. 本阶段目标

本阶段开发 RolePermission 模块，用于建立 Role 与 Permission 的多对多授权关系。

本阶段只实现角色权限关联，不实现 User、UserRole、Permission Guard、认证、当前用户上下文或当前用户权限计算。

## 2. Model

新增 Prisma Model：`RolePermission`。

字段：

- `id`
- `roleId`
- `permissionId`
- `grantedBy`
- `note`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. Relation

新增关系：

- `Role.rolePermissions`
- `Permission.rolePermissions`
- `RolePermission.role`
- `RolePermission.permission`

外键使用 `Restrict`，不使用 Cascade 物理删除。

## 4. Migration

新增独立 migration：

- `backend/prisma/migrations/20260716140000_add_role_permission/migration.sql`

该 migration 只创建 `role_permissions` 表、外键、索引和 partial unique index。

## 5. 唯一性

同一个未软删除 Role 和 Permission 最多只能存在一条有效关联。

使用 partial unique index：

- `role_permissions_active_role_permission_unique_idx`

## 6. DTO

新增 DTO：

- `CreateRolePermissionDto`
- `BatchGrantRolePermissionsDto`
- `BatchRevokeRolePermissionsDto`
- `UpdateRolePermissionDto`
- `DeleteRolePermissionQueryDto`
- `ListRolePermissionsQueryDto`
- `RolePermissionParamDto`

## 7. API

新增 API：

- `GET /api/v1/role-permissions`
- `GET /api/v1/role-permissions/:id`
- `GET /api/v1/role-permissions/roles/:roleId/permissions`
- `GET /api/v1/role-permissions/permissions/:permissionId/roles`
- `POST /api/v1/role-permissions`
- `POST /api/v1/role-permissions/batch-grant`
- `POST /api/v1/role-permissions/batch-revoke`
- `PUT /api/v1/role-permissions/:id`
- `DELETE /api/v1/role-permissions/:id?version=<number>`

## 8. Repository

新增 `RolePermissionRepository`。

Repository 只负责 Prisma 数据访问，包括：

- count
- findMany
- findActiveById
- findActiveRecordById
- findActiveRoleById
- findActivePermissionById
- findActiveByRoleAndPermission
- findAnyByRoleAndPermission
- create
- restore
- updateWithVersion
- softDeleteWithVersion

## 9. Service

新增 `RolePermissionService`。

Service 负责：

- 授权；
- 批量授权；
- 撤销授权；
- 批量撤销授权；
- 查询角色已有权限；
- 查询权限被哪些角色引用；
- Role 存在性与启用状态校验；
- Permission 存在性与启用状态校验；
- 重复授权幂等；
- 并发唯一约束处理；
- 软删除；
- 乐观锁；
- Logger。

## 10. 授权规则

授权前必须验证：

- Role 未软删除；
- Role `isEnabled=true`；
- Permission 未软删除；
- Permission `isEnabled=true`。

不可用 Role 或 Permission 返回 `NOT_FOUND`。

## 11. 重复授权幂等

重复授权处理：

- 有效关联已存在：直接返回现有关联；
- 软删除历史关联存在：恢复该关联；
- 并发唯一约束冲突：回查有效关联并返回。

## 12. 撤销规则

撤销只软删除 RolePermission：

- 设置 `deletedAt`
- `version+1`
- 不删除 Role
- 不删除 Permission

## 13. 乐观锁

更新备注和撤销授权均使用 `version`。

失败时返回 `VERSION_CONFLICT`。

## 14. Logger

复用 `BackendLoggerService`。

日志记录：

- 授权创建；
- 授权恢复；
- 授权幂等命中；
- 批量授权；
- 更新备注；
- 撤销授权；
- 批量撤销。

`grantedBy` 不直接写入日志，日志中只记录哈希摘要。

## 15. Validation

复用全局 `ValidationPipe`。

主要校验：

- UUID；
- `grantedBy` 长度；
- `note` 长度；
- `version` 正整数；
- 批量数组大小。

## 16. 创建文件

- `backend/prisma/migrations/20260716140000_add_role_permission/migration.sql`
- `backend/src/modules/role-permission/dto/create-role-permission.dto.ts`
- `backend/src/modules/role-permission/dto/batch-grant-role-permissions.dto.ts`
- `backend/src/modules/role-permission/dto/batch-revoke-role-permissions.dto.ts`
- `backend/src/modules/role-permission/dto/update-role-permission.dto.ts`
- `backend/src/modules/role-permission/dto/delete-role-permission-query.dto.ts`
- `backend/src/modules/role-permission/dto/list-role-permissions-query.dto.ts`
- `backend/src/modules/role-permission/dto/role-permission-param.dto.ts`
- `backend/src/modules/role-permission/role-permission.repository.ts`
- `backend/src/modules/role-permission/role-permission.service.ts`
- `backend/src/modules/role-permission/role-permission.controller.ts`
- `backend/src/modules/role-permission/role-permission.module.ts`
- `backend/src/modules/role-permission/role-permission.service.spec.ts`
- `backend/test/role-permission.e2e-spec.ts`
- `docs/backend/ROLE_PERMISSION_MODULE_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_20_ROLE_PERMISSION_REPORT.md`

## 17. 修改文件

- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`

## 18. 新增依赖

无。

## 19. 运行结果

实际执行：

- `pnpm db:generate`：通过，Prisma Client v6.19.3 已生成；
- `pnpm build`：通过；
- `pnpm typecheck`：通过；
- `pnpm lint`：通过；
- `pnpm test`：通过；
- `pnpm test:e2e`：未通过，原因是 Codex 沙箱禁止本地端口监听；
- 项目根目录 `pnpm run build`：通过。

单元测试结果：

- Test Suites: 24 passed, 24 total
- Tests: 220 passed, 220 total

e2e 运行日志显示 Nest 应用已初始化，并成功映射 RolePermission 路由：

- `GET /api/v1/role-permissions`
- `GET /api/v1/role-permissions/roles/:roleId/permissions`
- `GET /api/v1/role-permissions/permissions/:permissionId/roles`
- `GET /api/v1/role-permissions/:id`
- `POST /api/v1/role-permissions`
- `POST /api/v1/role-permissions/batch-grant`
- `POST /api/v1/role-permissions/batch-revoke`
- `PUT /api/v1/role-permissions/:id`
- `DELETE /api/v1/role-permissions/:id`

e2e 失败信息：

- `listen EPERM: operation not permitted 0.0.0.0`
- `Cannot read properties of null (reading 'port')`

该失败属于 Codex 沙箱端口监听限制，不是 RolePermission 模块编译或业务逻辑错误。e2e 测试文件已保留，未删除、未跳过。

## 20. 是否修改前端

否。

## 21. 是否新增 User

否。

## 22. 是否新增 UserRole

否。

## 23. 是否实现 Guard

否。

## 24. 是否实现认证

否。

## 25. 是否实现权限计算

否。

## 26. 是否修改 Role 业务逻辑

否。仅新增 `Role.rolePermissions` 反向关系。

## 27. 是否修改 Permission 业务逻辑

否。仅新增 `Permission.rolePermissions` 反向关系。

## 28. 下一阶段建议

如果进入用户授权体系，应单独设计 User / UserRole / Auth / Guard，不要在 RolePermission 模块中提前实现认证或鉴权执行逻辑。

## 29. Stage 20 验收结论

Stage 20 RolePermission Module 验收通过。

已满足：

- 新增 RolePermission Model；
- 新增 Role 与 Permission 的多对多关联；
- 新增独立 migration；
- 同一未软删除 Role + Permission 使用 partial unique index 防重复；
- 授权前校验 Role 未软删除且 `isEnabled=true`；
- 授权前校验 Permission 未软删除且 `isEnabled=true`；
- 支持单条授权；
- 支持重复授权幂等；
- 支持软删除历史授权恢复；
- 支持并发唯一约束回查；
- 支持批量授权；
- 支持查询角色已有权限；
- 支持查询权限被哪些角色引用；
- 支持更新授权备注；
- 支持单条撤销授权；
- 支持批量撤销授权；
- 撤销使用软删除；
- 更新和撤销使用乐观锁；
- Repository 只负责 Prisma；
- Service 负责业务规则、Logger、幂等、软删除、乐观锁和关联校验；
- 未新增 User；
- 未新增 UserRole；
- 未实现 Permission Guard；
- 未实现认证；
- 未实现当前用户权限计算；
- 未修改前端；
- `pnpm db:generate`、`pnpm build`、`pnpm typecheck`、`pnpm lint`、`pnpm test` 和前端构建均通过；
- e2e 测试因 Codex 沙箱 `listen EPERM` 无法完成端口监听，测试文件已保留。

## 30. Stage 20 RolePermission 修正与重新验收结果

### 30.1 原状态错误语义偏差

原实现将 Role 或 Permission 的“不存在、已软删除、已停用”统一处理为 `NOT_FOUND`，且 message 使用 `Role not found or disabled` / `Permission not found or disabled`。

该语义无法区分资源不存在和资源存在但已停用。

### 30.2 NOT_FOUND 与 CONFLICT 最终规则

最终规则：

- Role 不存在或已软删除：`NOT_FOUND`，message 为 `Role not found`；
- Role 存在但 `isEnabled=false`：`CONFLICT`，message 为 `Role is disabled`；
- Permission 不存在或已软删除：`NOT_FOUND`，message 为 `Permission not found`；
- Permission 存在但 `isEnabled=false`：`CONFLICT`，message 为 `Permission is disabled`。

Repository 查询未软删除 Role / Permission，Service 负责判断 `isEnabled`。

### 30.3 单条授权状态判断

`POST /api/v1/role-permissions` 的处理顺序调整为：

1. 验证 Role 存在且未软删除；
2. Role 停用时返回 `CONFLICT`；
3. 验证 Permission 存在且未软删除；
4. Permission 停用时返回 `CONFLICT`；
5. 检查已有关系；
6. 有效关系存在时幂等返回；
7. 已软删除关系存在时恢复；
8. 完全不存在时创建；
9. create 遇到 Prisma `P2002` 时重新查询有效关系；
10. 非 `P2002` 异常继续抛出。

原有幂等、恢复和 P2002 回查规则保留。

### 30.4 批量授权事务边界

`POST /api/v1/role-permissions/batch-grant` 使用单一 `DatabaseService.runInTransaction`。

事务内先完成 Role 校验和全部 Permission 校验，再进入创建/恢复/幂等处理。

### 30.5 批量授权全成全败规则

批量授权先对 `permissionIds` 去重，并一次查询全部未软删除 Permission。

如果任意 Permission 缺失、已软删除或停用：

- 整批失败；
- 不创建任何新关系；
- 不恢复任何旧关系；
- 不出现部分成功。

全部有效后才开始处理已有有效关系、软删除历史关系和新关系。

批量授权返回：

- `items`
- `existingCount`
- `restoredCount`
- `createdCount`

### 30.6 缺失 Permission 处理

批量授权中任意 Permission 不存在或已软删除时，返回：

- code：`NOT_FOUND`
- message：`Permission not found`

### 30.7 停用 Permission 处理

批量授权中任意 Permission 存在但停用时，返回：

- code：`CONFLICT`
- message：`Permission is disabled`

### 30.8 批量撤销事务

`POST /api/v1/role-permissions/batch-revoke` 调整为使用：

- `roleId`
- `permissionIds`

批量撤销使用单一事务。

事务内：

1. 验证 Role 存在且未软删除；
2. 对 `permissionIds` 去重；
3. 查询当前 Role 下匹配的有效 RolePermission；
4. 只软删除匹配关系；
5. 未授权 Permission 忽略。

返回：

- `requestedCount`
- `revokedCount`
- `notAssignedCount`

### 30.9 批量撤销 version 自增方式

批量撤销通过 Repository 的 `softDeleteByIds` 执行。

该方法使用 Prisma `updateMany`：

- 设置 `deletedAt=当前时间`；
- `version` 使用 `increment: 1`。

因此每条被撤销关系都会执行 `version+1`。

### 30.10 修改文件

- `backend/src/modules/role-permission/role-permission.repository.ts`
- `backend/src/modules/role-permission/role-permission.service.ts`
- `backend/src/modules/role-permission/dto/batch-revoke-role-permissions.dto.ts`
- `backend/src/modules/role-permission/role-permission.service.spec.ts`
- `backend/test/role-permission.e2e-spec.ts`
- `docs/backend/ROLE_PERMISSION_MODULE_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_20_ROLE_PERMISSION_REPORT.md`

### 30.11 db:generate 结果

通过。实际执行 `pnpm db:generate`，Prisma Client v6.19.3 已生成。

### 30.12 build 结果

通过。实际执行 `pnpm build`。

### 30.13 typecheck 结果

通过。实际执行 `pnpm typecheck`。

### 30.14 lint 结果

通过。实际执行 `pnpm lint`。

### 30.15 单元测试数量和结果

通过。实际执行 `pnpm test`：

- Test Suites: 24 passed, 24 total
- Tests: 226 passed, 226 total

RolePermission 专项测试：

- Test Suites: 1 passed, 1 total
- Tests: 19 passed, 19 total

### 30.16 e2e 结果

未通过，原因仍为 Codex 沙箱禁止本地端口监听：

- `listen EPERM: operation not permitted 0.0.0.0`
- `Cannot read properties of null (reading 'port')`

运行日志显示 Nest 应用已初始化，并成功映射 RolePermission 路由。e2e 测试文件已保留，未删除、未跳过。

### 30.17 是否修改 Model

否。本次修正未修改 RolePermission Model。

### 30.18 是否修改旧 Migration

否。本次修正未修改已提交 migration。

### 30.19 是否修改 Role 或 Permission 业务逻辑

否。本次只修改 RolePermission 模块内部查询和校验方式，没有修改 Role 或 Permission 模块业务逻辑。

### 30.20 是否新增 User 或 UserRole

否。

### 30.21 是否实现 Guard 或认证

否。

### 30.22 是否修改前端

否。项目根目录实际执行 `pnpm run build`，前端构建通过。

### 30.23 Stage 20 是否最终通过验收

Stage 20 RolePermission Module 验收通过。

已满足：

- Role 不存在或软删除返回 `NOT_FOUND`；
- Role 停用返回 `CONFLICT`；
- Permission 不存在或软删除返回 `NOT_FOUND`；
- Permission 停用返回 `CONFLICT`；
- 单条授权和批量授权语义一致；
- 批量授权使用事务；
- 任意无效 Permission 时整批失败；
- 批量失败不发生 create 或 restore；
- 批量撤销使用事务；
- 批量撤销每条被撤销记录 `version+1`；
- 原有幂等、恢复、P2002、软删除和乐观锁继续生效；
- 未修改 Role 和 Permission 业务逻辑；
- 未修改 Model 和旧 Migration；
- 未新增 User 或 UserRole；
- 未实现 Guard 或认证；
- 未修改前端；
- `pnpm db:generate`、`pnpm build`、`pnpm typecheck`、`pnpm lint`、`pnpm test` 和前端构建通过。
