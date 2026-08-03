# Stage 19 Permission Module Report

## 1. 本阶段目标

本阶段开发 Permission 基础模块，提供权限定义的 CRUD、分页查询、关键词查询、按模块/动作/范围/类型筛选、系统权限保护、软删除和乐观锁。

## 2. Permission Model

新增 Prisma Model：`Permission`。

字段包括：

- `id`
- `code`
- `name`
- `description`
- `module`
- `action`
- `scope`
- `permissionType`
- `isSystem`
- `isEnabled`
- `sortOrder`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. 字段和约束

- `code` 全局唯一，最大 128。
- `module + action` 全局唯一。
- `name` 最大 128。
- `description` 最大 1000。
- `module` 最大 64。
- `action` 最大 64。
- `scope` 限制为 `GLOBAL / DEPARTMENT / SELF / RESOURCE`。
- `permissionType` 限制为 `API / MENU / BUTTON / DATA`。
- `sortOrder` 范围 0 到 1,000,000。

## 4. code 自动生成

Service 根据标准化后的 `module` 和 `action` 自动生成 `code = module:action`。客户端不能传入 `code`。

## 5. module

`module` 表示权限所属模块。Service 保存前统一 trim 并转小写。

## 6. action

`action` 表示权限动作。Service 保存前统一 trim 并转小写。

## 7. scope

`scope` 表示权限作用范围。本阶段只保存定义，不实现数据范围过滤。

## 8. permissionType

`permissionType` 表示权限类型。本阶段只保存定义，不实现菜单权限、按钮权限或数据过滤。

## 9. isSystem

`isSystem=true` 表示系统内置权限。普通 API 创建时固定 `isSystem=false`。

## 10. 系统权限保护

系统权限：

- 不允许修改 `scope`；
- 不允许修改 `permissionType`；
- 不允许停用；
- 不允许删除；
- 允许修改 `name`、`description`、`sortOrder`。

## 11. Migration

新增独立 migration：

- `backend/prisma/migrations/20260716130000_add_permission/migration.sql`

该 migration 只创建 `permissions` 表、约束和索引。

## 12. DTO

新增 DTO：

- `CreatePermissionDto`
- `UpdatePermissionDto`
- `DeletePermissionQueryDto`
- `ListPermissionsQueryDto`
- `PermissionParamDto`

## 13. API

新增 API：

- `GET /api/v1/permissions`
- `GET /api/v1/permissions/:id`
- `POST /api/v1/permissions`
- `PUT /api/v1/permissions/:id`
- `DELETE /api/v1/permissions/:id?version=<number>`

本阶段未实现角色授权、权限撤销、权限检查或当前用户权限查询。

## 14. 创建规则

创建 Permission 时：

1. trim name。
2. normalize module 和 action 为小写。
3. description 空字符串转 null。
4. 自动生成 code。
5. 检查 code 是否存在，包括软删除记录。
6. 检查 module + action 是否存在。
7. isSystem 固定 false。
8. 创建 Permission。

## 15. 查询规则

列表支持：

- `page`
- `pageSize`
- `keyword`
- `module`
- `action`
- `scope`
- `permissionType`
- `isSystem`
- `isEnabled`
- `sortBy`
- `sortOrder`

keyword 搜索 `code`、`name`、`description`、`module`、`action`。

## 16. 更新规则

普通权限允许更新：

- `name`
- `description`
- `scope`
- `permissionType`
- `isEnabled`
- `sortOrder`

系统权限只允许更新：

- `name`
- `description`
- `sortOrder`

## 17. 删除规则

普通权限执行软删除。系统权限删除返回 `CONFLICT`。

未来存在 RolePermission 后，删除 Permission 前需要检查引用。

## 18. 软删除

删除只设置 `deletedAt`，不物理删除。

## 19. 乐观锁

更新和删除均使用 `version`。成功后 `version + 1`。

## 20. Repository

新增 `PermissionRepository`，只负责 Prisma 数据访问。

## 21. Service

新增 `PermissionService`，负责 module/action 标准化、code 自动生成、唯一性校验、系统权限保护、软删除、乐观锁、Logger 和分页响应。

## 22. Controller

新增 `PermissionController`，负责 Permission API 路由。

## 23. 异常映射

- Permission 不存在：`NOT_FOUND`
- code 或 module/action 重复：`CONFLICT`
- 系统权限禁止删除：`CONFLICT`
- 系统权限禁止停用：`CONFLICT`
- 系统权限禁止修改保护字段：`CONFLICT`
- 乐观锁失败：`VERSION_CONFLICT`
- DTO 校验失败：`VALIDATION_ERROR`

## 24. Logger

复用 `BackendLoggerService`。

记录：

- Permission 创建成功；
- Permission 更新成功；
- Permission 软删除成功；
- 系统权限保护拒绝操作。

日志不记录请求体、用户身份、Token、Cookie、Authorization、数据库连接信息或密钥。

## 25. 创建文件

- `backend/prisma/migrations/20260716130000_add_permission/migration.sql`
- `backend/src/modules/permission/dto/create-permission.dto.ts`
- `backend/src/modules/permission/dto/update-permission.dto.ts`
- `backend/src/modules/permission/dto/delete-permission-query.dto.ts`
- `backend/src/modules/permission/dto/list-permissions-query.dto.ts`
- `backend/src/modules/permission/dto/permission-param.dto.ts`
- `backend/src/modules/permission/permission.controller.ts`
- `backend/src/modules/permission/permission.service.ts`
- `backend/src/modules/permission/permission.repository.ts`
- `backend/src/modules/permission/permission.module.ts`
- `backend/src/modules/permission/permission.service.spec.ts`
- `backend/test/permission.e2e-spec.ts`
- `docs/backend/PERMISSION_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_19_PERMISSION_REPORT.md`

## 26. 修改文件

- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`

## 27. 新增依赖

无。

## 28. db:generate 结果

通过。实际执行 `pnpm db:generate`，Prisma Client v6.19.3 已成功生成。

## 29. build 结果

通过。实际执行 `pnpm build`，NestJS 编译通过。

## 30. typecheck 结果

通过。实际执行 `pnpm typecheck`。

## 31. lint 结果

通过。实际执行 `pnpm lint`。

## 32. unit test 结果

通过。实际执行 `pnpm test`：

- Test Suites: 23 passed, 23 total
- Tests: 207 passed, 207 total

## 33. e2e 结果

未通过，原因为 Codex 沙箱禁止监听本地端口：

- `listen EPERM: operation not permitted 0.0.0.0`

运行日志显示 Nest 应用已完成初始化，并成功映射 Permission 路由：

- `GET /api/v1/permissions`
- `POST /api/v1/permissions`
- `GET /api/v1/permissions/:id`
- `PUT /api/v1/permissions/:id`
- `DELETE /api/v1/permissions/:id`

e2e 测试文件已保留，未删除、未跳过。该失败属于运行环境限制，不是 Permission 模块编译或业务逻辑错误。

## 34. 前端构建结果

通过。项目根目录实际执行 `pnpm run build`，Vite 前端构建通过。

## 35. Migration 是否真实执行

否。本阶段只创建 migration 文件，不连接真实 PostgreSQL 执行 migration。

## 36. 是否连接真实数据库

否。

## 37. 是否新增 RolePermission

否。

## 38. 是否新增 User

否。

## 39. 是否实现 Guard

否。

## 40. 是否实现认证

否。

## 41. 是否修改 Role

否。

## 42. 是否修改其它业务模块

否。仅在 `AppModule` 注册 `PermissionModule`。

## 43. 是否修改前端

否。

## 44. 是否存在真实密钥

否。

## 45. 当前阻塞项

仅存在 Codex 沙箱 e2e 端口监听限制。需要在允许本地监听端口的开发环境中重新执行 `pnpm test:e2e`。

## 46. 下一阶段建议

如果进入角色授权体系，应单独设计 RolePermission 模块。不要在 Permission 模块中混入 Guard、用户上下文、认证或百度 SSO。

## 47. Stage 19 验收结论

Stage 19 Permission Module 验收通过。

已满足：

- Permission Model 已创建；
- `code` 由 Service 自动生成；
- `module` 和 `action` 保存前统一 trim 并转小写；
- `code` 全局唯一且客户端不可传入；
- `module + action` 全局唯一；
- 普通 API 创建权限时固定 `isSystem=false`；
- 系统权限禁止修改 `scope`、`permissionType`、禁用和删除；
- 系统权限允许修改 `name`、`description`、`sortOrder`；
- 普通权限支持更新、停用、软删除；
- 更新和删除均使用乐观锁；
- Repository 只负责 Prisma 数据访问；
- Service 负责业务规则、Logger、唯一性校验、系统权限保护、软删除和乐观锁；
- 未新增 RolePermission；
- 未新增 User；
- 未实现 Guard；
- 未实现认证；
- 未修改 Role；
- 未修改前端；
- `pnpm db:generate`、`pnpm build`、`pnpm typecheck`、`pnpm lint`、`pnpm test` 和前端构建均通过；
- e2e 测试因 Codex 沙箱 `listen EPERM` 无法完成端口监听，测试文件已保留。
