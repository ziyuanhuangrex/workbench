# Stage 21 User Module Report

## 1. 本阶段目标

本阶段开发 User 用户基础模块，用于保存企业知识工作台的用户基础档案。

本阶段只实现 User 自身，包括 Prisma Model、Department 基础归属关系、CRUD API、分页查询、部门筛选、状态管理、系统用户保护、软删除、乐观锁、DTO、Controller、Service、Repository、单元测试和 e2e 测试文件。

本阶段不实现 UserRole、登录、JWT、Session、百度 SSO、Permission Guard、当前用户上下文、密码认证或 Favorite / RecentUsage 的 `userKey` 迁移。

## 2. User Model

新增 Prisma Model：`User`。

字段：

- `id`
- `externalId`
- `username`
- `displayName`
- `email`
- `phone`
- `employeeNumber`
- `departmentId`
- `userType`
- `status`
- `isSystem`
- `lastLoginAt`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. 字段和约束

主要约束：

- `id`：UUID 主键；
- `username`：必填、全局唯一；
- `externalId`：可选、非空唯一；
- `email`：可选、非空唯一；
- `employeeNumber`：可选、非空唯一；
- `departmentId`：可选 UUID，关联 Department；
- `userType`：`INTERNAL`、`EXTERNAL`、`SERVICE`；
- `status`：`ACTIVE`、`DISABLED`、`LOCKED`；
- `isSystem`：默认 `false`；
- `deletedAt`：软删除；
- `version`：乐观锁。

## 4. externalId

`externalId` 用于未来保存百度 SSO 或组织账号系统中的稳定身份标识。

当前阶段未接入真实 SSO，不保存 Token、Cookie、Ticket、密码或密钥。普通更新接口不允许修改 `externalId`。

## 5. username

`username` 创建时 trim 并统一转为小写。

`username` 全局唯一，包括软删除记录，创建后不可修改。

当前 `username` 只是用户档案字段，不代表已经实现密码登录。

## 6. displayName

`displayName` 必填，trim 后不能为空，用于界面展示。

系统用户允许修改 `displayName`。

## 7. email

`email` 可选。

规则：

- 空字符串转为 `null`；
- 非空时 trim 并统一转为小写；
- 非空时全局唯一；
- 更新时重新校验唯一性。

## 8. employeeNumber

`employeeNumber` 可选。

规则：

- 空字符串转为 `null`；
- 非空时全局唯一；
- 更新时重新校验唯一性。

## 9. Department Relation

新增关系：

- `User.departmentId` 关联 `Department.id`；
- `Department.users` 作为反向集合。

User 可以属于零个或一个主要 Department。

本阶段没有创建 UserDepartment 多对多表，也没有修改 Department 现有 API 行为。Department 删除前是否存在有效 User 引用，应在后续 Department 关联完整性阶段处理。

## 10. userType

`userType` 使用普通字符串，允许：

- `INTERNAL`
- `EXTERNAL`
- `SERVICE`

默认 `INTERNAL`。

本阶段只保存类型，不实现不同登录方式。

## 11. status

`status` 使用普通字符串，允许：

- `ACTIVE`
- `DISABLED`
- `LOCKED`

普通创建接口支持 `ACTIVE` 和 `DISABLED`，不允许普通 API 创建 `LOCKED` 用户。状态调整接口支持 `ACTIVE`、`DISABLED`、`LOCKED`。

状态变化当前不影响登录，因为 Auth 尚未开发。

## 12. isSystem

普通 `POST /users` 不暴露 `isSystem`。

创建用户时固定 `isSystem=false`。

系统用户未来应由 seed、初始化脚本或内部身份同步适配器创建。本阶段不创建 seed。

## 13. Migration

新增独立 migration：

- `backend/prisma/migrations/20260716150000_add_user/migration.sql`

该 migration 只新增 `users` 表、Department 外键、唯一约束、索引和检查约束。

未修改旧 migration。

## 14. DTO

新增 DTO：

- `CreateUserDto`
- `UpdateUserDto`
- `UpdateUserDepartmentDto`
- `UpdateUserStatusDto`
- `DeleteUserQueryDto`
- `ListUsersQueryDto`
- `UserParamDto`

DTO 复用全局 ValidationPipe。

## 15. API

新增 API：

- `GET /api/v1/users`
- `GET /api/v1/users/:id`
- `POST /api/v1/users`
- `PUT /api/v1/users/:id`
- `PATCH /api/v1/users/:id/department`
- `PATCH /api/v1/users/:id/status`
- `DELETE /api/v1/users/:id?version=<number>`

未实现：

- `/users/:id/roles`
- UserRole；
- 登录；
- `/me`；
- 重置密码；
- 修改密码；
- 权限查询。

## 16. 创建规则

创建 User 时：

- trim 并小写 `username`；
- trim `displayName`；
- 非空 `email` trim 并小写；
- `externalId`、`phone`、`employeeNumber` 空字符串转为 `null`；
- 检查 `username`、`externalId`、`email`、`employeeNumber` 唯一性；
- `departmentId` 提供时验证 Department 未软删除；
- 固定 `isSystem=false`；
- 固定 `lastLoginAt=null`。

唯一冲突返回 `CONFLICT`。

## 17. 查询规则

列表支持：

- `page`
- `pageSize`
- `keyword`
- `departmentId`
- `userType`
- `status`
- `isSystem`
- `sortBy`
- `sortOrder`

keyword 搜索：

- `username`
- `displayName`
- `email`
- `phone`
- `employeeNumber`
- `externalId`

默认排除 `deletedAt` 非空记录。

返回 Department 摘要，不返回 Role、Permission、UserRole、Token、Cookie、密码或密钥。

## 18. 更新规则

`PUT /users/:id` 允许修改：

- `displayName`
- `email`
- `phone`
- `employeeNumber`
- `userType`

禁止修改：

- `username`
- `externalId`
- `departmentId`
- `status`
- `isSystem`
- `lastLoginAt`

系统用户额外禁止修改 `userType`。

更新使用 `version` 乐观锁。

## 19. 部门调整

接口：

- `PATCH /api/v1/users/:id/department`

规则：

- `departmentId=null` 表示解除部门归属；
- 非空时验证 Department 存在且未软删除；
- 使用 `version` 乐观锁；
- 成功后 `version+1`。

## 20. 状态调整

接口：

- `PATCH /api/v1/users/:id/status`

规则：

- 使用 `version` 乐观锁；
- 普通用户允许 `ACTIVE`、`DISABLED`、`LOCKED`；
- 系统用户不能被设置为 `DISABLED` 或 `LOCKED`。

## 21. 系统用户保护

系统用户保护规则：

- 禁止删除；
- 禁止停用；
- 禁止锁定；
- 禁止修改 `userType`；
- 允许修改 `displayName`、`email`、`phone`、`departmentId`。

保护失败返回 `CONFLICT`。

## 22. 删除规则

`DELETE /users/:id?version=<number>` 执行软删除。

普通用户删除：

- 设置 `deletedAt`；
- `version+1`。

系统用户删除返回 `CONFLICT`。

## 23. 软删除

User 删除采用 `deletedAt` 软删除，不物理删除。

默认查询排除软删除 User。

## 24. 乐观锁

以下操作使用 `version`：

- 普通更新；
- 部门调整；
- 状态调整；
- 删除。

版本冲突返回 `VERSION_CONFLICT`。

## 25. Repository

新增 `UserRepository`。

Repository 只负责 Prisma 数据访问，包括：

- `count`
- `findMany`
- `findActiveById`
- `findActiveRecordById`
- `findByUsername`
- `findByExternalId`
- `findByEmail`
- `findByEmployeeNumber`
- `findActiveDepartmentById`
- `create`
- `updateWithVersion`
- `updateDepartmentWithVersion`
- `updateStatusWithVersion`
- `softDeleteWithVersion`

Repository 不记录日志、不包装响应、不抛 HTTP 异常、不查询 Role 或 Permission。

## 26. Service

新增 `UserService`。

Service 负责：

- 字段标准化；
- 唯一性校验；
- Department 有效性校验；
- User 创建；
- User 查询；
- User 更新；
- 部门调整；
- 状态调整；
- 系统用户保护；
- 软删除；
- 乐观锁；
- Logger。

Service 不实现登录、密码、角色分配、权限计算，也不修改 Favorite 或 RecentUsage。

## 27. Controller

新增 `UserController`。

Controller 负责路由绑定、DTO 接收和调用 Service。

统一响应、统一异常、Validation 和 RequestId 均复用既有全局基础设施。

## 28. 异常映射

异常映射：

- User 不存在：`NOT_FOUND`
- Department 不存在：`NOT_FOUND`
- `username` / `externalId` / `email` / `employeeNumber` 冲突：`CONFLICT`
- 系统用户禁止删除：`CONFLICT`
- 系统用户禁止停用或锁定：`CONFLICT`
- 系统用户禁止修改 `userType`：`CONFLICT`
- 乐观锁失败：`VERSION_CONFLICT`
- Validation：`VALIDATION_ERROR`

未创建第二套错误结构。

## 29. Logger

复用 `BackendLoggerService`。

记录：

- User 创建成功；
- User 更新成功；
- User 部门调整成功；
- User 状态调整成功；
- User 软删除成功；
- 系统用户保护拒绝操作。

日志不记录 email 全文、phone、externalId 全文、employeeNumber 全文、请求体、Token、Cookie、Authorization、SSO Ticket、密码、数据库连接信息或密钥。

## 30. 创建文件

- `backend/prisma/migrations/20260716150000_add_user/migration.sql`
- `backend/src/modules/user/dto/create-user.dto.ts`
- `backend/src/modules/user/dto/update-user.dto.ts`
- `backend/src/modules/user/dto/update-user-department.dto.ts`
- `backend/src/modules/user/dto/update-user-status.dto.ts`
- `backend/src/modules/user/dto/delete-user-query.dto.ts`
- `backend/src/modules/user/dto/list-users-query.dto.ts`
- `backend/src/modules/user/dto/user-param.dto.ts`
- `backend/src/modules/user/user.repository.ts`
- `backend/src/modules/user/user.service.ts`
- `backend/src/modules/user/user.controller.ts`
- `backend/src/modules/user/user.module.ts`
- `backend/src/modules/user/user.service.spec.ts`
- `backend/test/user.e2e-spec.ts`
- `docs/backend/USER_MODULE_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_21_USER_REPORT.md`

## 31. 修改文件

- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`

## 32. 新增依赖

无。

## 33. db:generate 结果

执行：

- `pnpm db:generate`

结果：

- 通过；
- Prisma Client v6.19.3 已生成。

## 34. build 结果

执行：

- `pnpm build`

结果：

- 通过。

## 35. typecheck 结果

执行：

- `pnpm typecheck`

结果：

- 通过。

## 36. lint 结果

执行：

- `pnpm lint`

结果：

- 通过。

## 37. unit test 结果

执行：

- `pnpm test`

结果：

- 通过；
- Test Suites：25 passed；
- Tests：243 passed。

## 38. e2e 结果

执行：

- `pnpm test:e2e`

结果：

- 未通过；
- 失败原因是 Codex 沙箱禁止本地端口监听；
- 核心错误为 `listen EPERM: operation not permitted 0.0.0.0`；
- 已保留 `backend/test/user.e2e-spec.ts`；
- 未删除测试；
- 未使用 `test.skip`；
- 未修改监听方式规避沙箱限制。

## 39. 前端构建结果

项目根目录执行：

- `pnpm run build`

结果：

- 通过。

## 40. Migration 是否真实执行

否。

本阶段只创建独立 migration 文件并生成 Prisma Client，未连接真实 PostgreSQL，也未伪造 migration 已执行。

## 41. 是否连接真实数据库

否。

单元测试使用 mock Repository，不连接真实 PostgreSQL。

## 42. 是否新增 UserRole

否。

## 43. 是否实现 Auth

否。

## 44. 是否实现 SSO

否。

## 45. 是否实现 Guard

否。

## 46. 是否修改 Department 业务逻辑

否。

仅在 Prisma `Department` Model 中增加 `users User[]` 反向关系。

## 47. 是否修改其它业务模块

否。

仅在 `AppModule` 注册 `UserModule`。

## 48. 是否修改 Favorite / RecentUsage

否。

Favorite 与 RecentUsage 仍使用开发阶段临时 `userKey`。

## 49. 是否修改前端

否。

## 50. 是否存在密码或真实密钥

否。

User Model、DTO、Service、测试和文档均未新增密码字段、密码哈希、Token、Cookie、SSO Ticket 或真实密钥。

## 51. 当前阻塞项

当前唯一阻塞项是 Codex 沙箱环境禁止本地端口监听，导致 e2e 测试无法在该环境完成。

在允许监听本地端口的开发环境中，需要重新执行：

- `pnpm test:e2e`

## 52. 下一阶段建议

下一阶段如继续用户体系，应单独设计 UserRole 或认证相关阶段。

建议不要在 User 模块中混入登录、权限计算、百度 SSO 或 Guard。

## 53. Stage 21 验收结论

Stage 21 User Module 后端代码、Prisma Client 生成、build、typecheck、lint、单元测试和前端构建均已通过。

本阶段严格限制在 User 基础模块，未新增 UserRole，未实现 Auth、SSO、Guard，未修改 Favorite / RecentUsage，未修改前端。

由于当前 Codex 沙箱 `listen EPERM`，e2e 测试需要在可监听端口的本地或 CI 环境复验。
