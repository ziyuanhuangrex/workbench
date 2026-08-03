# Stage 18 Role Module Report

## 1. 本阶段目标

本阶段开发 Role 基础模块，提供角色定义的 CRUD、分页查询、关键词查询、启停状态、系统角色保护、软删除和乐观锁。

## 2. Role Model

新增 Prisma Model：`Role`。

字段包括：

- `id`
- `code`
- `name`
- `description`
- `roleType`
- `isSystem`
- `isEnabled`
- `sortOrder`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. 字段和约束

- `code` 全局唯一，最大 64。
- `name` 最大 128。
- `description` 最大 1000。
- `roleType` 最大 32。
- `sortOrder` 范围 0 到 1,000,000。
- `deletedAt` 用于软删除。
- `version` 用于乐观锁。

## 4. code 标准化

Service 在创建前对 `code` 进行 trim 和小写转换。`code` 创建后不可通过更新接口修改。

## 5. roleType

允许值：

- `SYSTEM`
- `BUSINESS`
- `CUSTOM`

普通 API 创建只允许 `BUSINESS` 和 `CUSTOM`。

## 6. isSystem

`isSystem=true` 表示系统内置角色。普通 API 不暴露 `isSystem` 字段，系统角色留给未来 seed 初始化。

## 7. 系统角色保护

系统角色：

- 不允许修改 `roleType`；
- 不允许停用；
- 不允许删除；
- 允许修改 `name`、`description`、`sortOrder`。

## 8. Migration

新增独立 migration：

- `backend/prisma/migrations/20260715120000_add_role/migration.sql`

该 migration 只创建 `roles` 表、约束和索引。

## 9. DTO

新增 DTO：

- `CreateRoleDto`
- `UpdateRoleDto`
- `DeleteRoleQueryDto`
- `ListRolesQueryDto`
- `RoleParamDto`

## 10. API

新增 API：

- `GET /api/v1/roles`
- `GET /api/v1/roles/:id`
- `POST /api/v1/roles`
- `PUT /api/v1/roles/:id`
- `DELETE /api/v1/roles/:id?version=<number>`

本阶段未实现角色权限、角色用户或批量角色接口。

## 11. 创建规则

创建普通 Role 时：

1. trim 并小写 code。
2. trim name。
3. description 空字符串转 null。
4. 检查 code 全表唯一，包括软删除记录。
5. roleType 只允许 BUSINESS 或 CUSTOM。
6. isSystem 固定 false。
7. 创建 Role。

## 12. 查询规则

列表支持：

- `page`
- `pageSize`
- `keyword`
- `roleType`
- `isSystem`
- `isEnabled`
- `sortBy`
- `sortOrder`

keyword 搜索 `code`、`name`、`description`。

## 13. 更新规则

普通角色允许更新：

- `name`
- `description`
- `roleType`
- `isEnabled`
- `sortOrder`

系统角色只允许更新：

- `name`
- `description`
- `sortOrder`

## 14. 删除规则

普通角色执行软删除。系统角色删除返回 `CONFLICT`。

未来存在 UserRole 或 RolePermission 后，删除 Role 前需要检查引用。

## 15. 软删除

删除只设置 `deletedAt`，不物理删除。

## 16. 乐观锁

更新和删除均使用 `version`。成功后 `version + 1`。

## 17. Repository

新增 `RoleRepository`，只负责 Prisma 数据访问。

## 18. Service

新增 `RoleService`，负责 code 标准化、唯一性校验、系统角色保护、软删除、乐观锁、Logger 和分页响应。

## 19. Controller

新增 `RoleController`，负责 Role API 路由。

## 20. 异常映射

- Role 不存在：`NOT_FOUND`
- code 重复：`CONFLICT`
- 系统角色禁止删除：`CONFLICT`
- 系统角色禁止停用：`CONFLICT`
- 系统角色禁止改变 roleType：`CONFLICT`
- 乐观锁失败：`VERSION_CONFLICT`
- DTO 校验失败：`VALIDATION_ERROR`

## 21. Logger

复用 `BackendLoggerService`。

记录：

- Role 创建成功；
- Role 更新成功；
- Role 软删除成功；
- 系统角色保护拒绝操作。

日志不记录请求体、用户身份、Token、Cookie、Authorization、数据库连接信息或密钥。

## 22. 创建文件

- `backend/prisma/migrations/20260715120000_add_role/migration.sql`
- `backend/src/modules/role/dto/create-role.dto.ts`
- `backend/src/modules/role/dto/update-role.dto.ts`
- `backend/src/modules/role/dto/delete-role-query.dto.ts`
- `backend/src/modules/role/dto/list-roles-query.dto.ts`
- `backend/src/modules/role/dto/role-param.dto.ts`
- `backend/src/modules/role/role.controller.ts`
- `backend/src/modules/role/role.service.ts`
- `backend/src/modules/role/role.repository.ts`
- `backend/src/modules/role/role.module.ts`
- `backend/src/modules/role/role.service.spec.ts`
- `backend/test/role.e2e-spec.ts`
- `docs/backend/ROLE_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_18_ROLE_REPORT.md`

## 23. 修改文件

- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`

## 24. 新增依赖

无。

## 25. db:generate 结果

通过。

执行结果：

- Prisma schema 加载成功；
- Prisma Client v6.19.3 生成成功。

## 26. build 结果

通过。

执行命令：

- `pnpm build`

## 27. typecheck 结果

通过。

执行命令：

- `pnpm typecheck`

## 28. lint 结果

通过。

执行命令：

- `pnpm lint`

## 29. unit test 结果

通过。

执行命令：

- `pnpm test`

- Test Suites: 22 passed, 22 total
- Tests: 192 passed, 192 total

## 30. e2e 结果

未通过，原因是当前 Codex 沙箱环境限制监听端口。

执行命令：

- `pnpm test:e2e`

实际现象：

- Nest 应用初始化成功；
- Role 路由已完成映射；
- 出现 `listen EPERM: operation not permitted 0.0.0.0`；
- supertest 随后出现 `Cannot read properties of null (reading 'port')`。

该问题与前序阶段一致，属于沙箱网络监听限制。本阶段已保留 e2e 测试文件，未跳过、未删除、未改变监听方式规避。

## 31. 前端构建结果

通过。

执行命令：

- 项目根目录 `pnpm run build`

结果：

- Vite production build 成功；
- 未修改前端代码。

## 32. Migration 是否真实执行

否。本阶段只创建 migration 文件，不连接真实 PostgreSQL 执行 migration。

## 33. 是否连接真实数据库

否。

## 34. 是否新增 Permission

否。

## 35. 是否新增 User

否。

## 36. 是否新增 UserRole 或 RolePermission

否。

## 37. 是否实现认证

否。

## 38. 是否修改其它业务模块

否。仅在 `AppModule` 注册 `RoleModule`。

## 39. 是否修改前端

否。

## 40. 是否存在真实密钥

否。

## 41. 当前阻塞项

当前仅存在 Codex 沙箱 e2e 端口监听限制。后端 db:generate、build、typecheck、lint、unit test 和前端构建均已通过。

## 42. 下一阶段建议

如果进入权限体系，应单独设计 Permission 与 RolePermission。不要在 Role 模块中混入授权、Guard、UserRole 或百度 SSO。

## 43. Stage 18 验收结论

Stage 18 Role Module 验收通过。

满足项：

- Role Model 已创建；
- code 全局唯一且统一小写；
- code 不可修改；
- 普通 API 不允许创建 SYSTEM Role；
- 普通 API 不允许设置 isSystem=true；
- roleType 只允许 BUSINESS / CUSTOM 创建；
- 系统角色不允许修改 roleType；
- 系统角色不允许停用；
- 系统角色不允许删除；
- 普通角色可更新、停用和软删除；
- 软删除完成；
- 乐观锁完成；
- 未新增 Permission；
- 未新增 User；
- 未新增 UserRole 或 RolePermission；
- 未实现认证；
- 未修改其它业务模块行为；
- 未修改前端；
- db:generate、build、typecheck、lint、unit test 和前端构建通过。

说明：

- e2e 测试文件已创建并保留；
- e2e 当前未通过的唯一阻塞为 Codex 沙箱 `listen EPERM` 限制。
