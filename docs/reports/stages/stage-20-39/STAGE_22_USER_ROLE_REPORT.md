# Stage 22 User Role Module Report

## 1. 本阶段目标

本阶段开发 UserRole 用户角色关联模块，用于表示某个 User 被分配了某个 Role。

本阶段只实现 UserRole，不实现 Auth、JWT、Session、百度 SSO、当前用户上下文、Permission Guard、Permission Decorator、最终用户权限计算或 ResourcePermission。

## 2. UserRole Model

新增 Prisma Model：`UserRole`。

字段：

- `id`
- `userId`
- `roleId`
- `assignedBy`
- `note`
- `expiresAt`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. User Relation

新增关系：

- `User.userRoles`
- `UserRole.user`

UserRole 通过 `userId` 关联 User，外键使用 Restrict，不使用 Cascade。

只允许 ACTIVE User 新增或恢复角色关系。

## 4. Role Relation

新增关系：

- `Role.userRoles`
- `UserRole.role`

UserRole 通过 `roleId` 关联 Role，外键使用 Restrict，不使用 Cascade。

只允许 `isEnabled=true` 的 Role 新增或恢复关系。

## 5. assignedBy

`assignedBy` 是当前未实现认证时的临时操作主体标识。

数据库保存 `assignedBy`，但日志不记录明文，只记录 `assignedByHash`。

当前未保存 Token、Cookie、Session、密码或 SSO Ticket。

## 6. expiresAt

`expiresAt` 可为空。

规则：

- `null` 表示长期有效；
- 非空时必须晚于当前时间；
- 过期关系不自动软删除；
- 单条详情可以返回过期关系并标记 `expired=true`；
- 当前有效角色和角色当前用户查询会过滤过期关系。

## 7. Migration

新增独立 migration：

- `backend/prisma/migrations/20260716160000_add_user_role/migration.sql`

该 migration 只新增 `user_roles` 表、User / Role 外键、索引、partial unique index 和检查约束。

未修改旧 migration。

## 8. partial unique index

同一 User 与 Role 最多存在一个未软删除有效关系。

使用 PostgreSQL partial unique index：

- `user_roles_active_user_role_unique_idx`

## 9. DTO

新增 DTO：

- `CreateUserRoleDto`
- `UpdateUserRoleDto`
- `DeleteUserRoleQueryDto`
- `ListUserRolesQueryDto`
- `BatchAssignUserRolesDto`
- `BatchRevokeUserRolesDto`
- `UserRoleParamDto`

## 10. API

新增 API：

- `GET /api/v1/user-roles`
- `GET /api/v1/user-roles/:id`
- `POST /api/v1/user-roles`
- `PUT /api/v1/user-roles/:id`
- `DELETE /api/v1/user-roles/:id?version=<number>`
- `POST /api/v1/user-roles/batch-assign`
- `POST /api/v1/user-roles/batch-revoke`
- `GET /api/v1/user-roles/users/:userId/roles`
- `GET /api/v1/user-roles/roles/:roleId/users`

未修改 UserController 或 RoleController。

## 11. 单条分配

`POST /api/v1/user-roles` 实现单条角色分配。

规则：

- trim `assignedBy`；
- 校验 User 存在且未软删除；
- 校验 User `status=ACTIVE`；
- 校验 Role 存在且未软删除；
- 校验 Role `isEnabled=true`；
- 校验 `expiresAt`；
- 有效关系存在时幂等返回；
- 软删除关系存在时恢复；
- 不存在时创建。

## 12. 重复分配幂等

重复有效分配：

- 返回现有关系；
- 不创建新记录；
- 不增加 `version`；
- 不返回 `CONFLICT`。

## 13. 恢复分配

软删除历史关系重新分配：

- 保留原 `id`；
- `deletedAt=null`；
- 更新 `assignedBy`；
- 更新 `note`；
- 更新 `expiresAt`；
- `version+1`。

## 14. P2002

单条分配创建时处理 Prisma P2002：

- 重新查询当前有效关系；
- 存在则幂等返回；
- 不存在则返回安全内部错误；
- 不暴露 Prisma 原始错误。

## 15. 批量分配

`POST /api/v1/user-roles/batch-assign` 实现批量分配。

返回：

- `userId`
- `requestedCount`
- `existingCount`
- `restoredCount`
- `createdCount`
- `items`

## 16. 批量分配事务

批量分配使用单一事务。

同一批次中：

- roleIds 去重；
- 校验 User；
- 一次查询全部 Role；
- 查询已有 UserRole；
- 已有效关系保持不变；
- 已软删除关系恢复；
- 不存在关系创建。

## 17. 批量分配失败策略

批量分配全成全败。

任意 Role 缺失、已软删除或停用时：

- 整批失败；
- 不创建；
- 不恢复；
- 不允许部分成功。

## 18. 批量撤销

`POST /api/v1/user-roles/batch-revoke` 实现批量撤销。

规则：

- 使用单一事务；
- 只要求 User 存在且未软删除；
- DISABLED / LOCKED User 仍允许撤销角色；
- roleIds 去重；
- 只软删除当前有效关系；
- 未分配 Role 忽略；
- 被撤销关系 `version+1`。

## 19. 列表

`GET /api/v1/user-roles` 支持：

- 分页；
- `userId`；
- `roleId`；
- `departmentId`；
- `userType`；
- `userStatus`；
- `roleType`；
- `isSystemRole`；
- `includeExpired`；
- `keyword`；
- 排序。

默认排除：

- UserRole 软删除；
- User 软删除；
- Role 软删除；
- 已过期关系。

管理列表不强制过滤 User.status 或 Role.isEnabled。

## 20. 详情

`GET /api/v1/user-roles/:id` 返回未软删除关系。

如果关系已过期但未软删除，仍返回并标记 `expired=true`。

不返回 Permission、RolePermission、Token、Cookie、密码或 SSO Ticket。

## 21. 当前有效角色查询

`GET /api/v1/user-roles/users/:userId/roles` 返回用户当前有效角色。

过滤：

- UserRole 软删除；
- UserRole 已过期；
- User 软删除；
- User 非 ACTIVE；
- Role 软删除；
- Role 停用。

User 不存在返回 `NOT_FOUND`。

User 为 DISABLED 或 LOCKED 时返回用户摘要和空角色数组。

该接口不计算 Permission。

## 22. 角色用户查询

`GET /api/v1/user-roles/roles/:roleId/users` 返回角色当前有效用户。

过滤：

- UserRole 软删除；
- UserRole 已过期；
- User 软删除；
- User 非 ACTIVE；
- Role 软删除；
- Role 停用。

Role 不存在返回 `NOT_FOUND`。

Role 停用时返回角色摘要和空用户数组。

## 23. 更新 note / expiresAt

`PUT /api/v1/user-roles/:id` 只允许更新：

- `note`
- `expiresAt`
- `version`

不允许修改：

- `userId`
- `roleId`
- `assignedBy`
- `createdAt`

`expiresAt` 非空时必须晚于当前时间。

## 24. 单条撤销

`DELETE /api/v1/user-roles/:id?version=<number>` 执行单条撤销。

行为：

- 软删除 UserRole；
- `version+1`；
- 不删除 User；
- 不删除 Role。

## 25. 软删除

UserRole 撤销使用 `deletedAt` 软删除，不物理删除。

默认查询排除软删除关系。

## 26. 乐观锁

以下操作使用 `version`：

- 更新 note / expiresAt；
- 单条撤销。

版本冲突返回 `VERSION_CONFLICT`。

## 27. Repository

新增 `UserRoleRepository`。

Repository 只负责 Prisma 数据访问，包括：

- count；
- findMany；
- findActiveById；
- findActiveRecordById；
- findUserById；
- findRoleById；
- findRolesByIds；
- findActiveByUserAndRole；
- findAnyByUserAndRole；
- findRelationsByUserAndRoleIds；
- create；
- restore；
- updateWithVersion；
- softDeleteWithVersion；
- softDeleteByIds；
- findCurrentRolesByUserId；
- findCurrentUsersByRoleId。

Repository 不记录日志、不包装响应、不抛 HTTP 异常、不查询 Permission、不实现 Guard。

## 28. Service

新增 `UserRoleService`。

Service 负责：

- 单条角色分配；
- 重复分配幂等；
- 软删除关系恢复；
- P2002 并发处理；
- 批量分配；
- 批量撤销；
- User / Role 状态校验；
- expiresAt 校验；
- 列表和详情；
- 当前角色查询；
- 角色用户查询；
- 更新 note / expiresAt；
- 单条撤销；
- 软删除；
- 乐观锁；
- Logger；
- 分页映射。

Service 不计算 Permission、不实现 Guard、不实现登录、不修改 User 或 Role。

## 29. Controller

新增 `UserRoleController`。

Controller 只负责路由绑定、DTO 接收和调用 Service。

统一响应、统一异常、Validation 和 RequestId 均复用既有全局基础设施。

## 30. 异常映射

异常映射：

- User 不存在：`NOT_FOUND`
- Role 不存在：`NOT_FOUND`
- UserRole 不存在：`NOT_FOUND`
- User DISABLED：`CONFLICT`
- User LOCKED：`CONFLICT`
- Role 停用：`CONFLICT`
- `expiresAt` 非法：`BAD_REQUEST`
- 更新或单条撤销版本冲突：`VERSION_CONFLICT`
- Validation：`VALIDATION_ERROR`
- 未知 Prisma 错误：`INTERNAL_ERROR`

重复分配幂等，不返回 `CONFLICT`。

## 31. Logger 脱敏

复用 `BackendLoggerService`。

日志记录：

- 单条分配创建；
- 分配恢复；
- 重复分配幂等；
- 批量分配结果；
- UserRole 更新；
- 单条撤销；
- 批量撤销结果。

日志不记录 `assignedBy` 明文，只记录 `assignedByHash`。

日志不记录 email、phone、employeeNumber、externalId、Token、Cookie、Authorization、密码、数据库连接信息或密钥。

## 32. 创建文件

- `backend/prisma/migrations/20260716160000_add_user_role/migration.sql`
- `backend/src/modules/user-role/dto/create-user-role.dto.ts`
- `backend/src/modules/user-role/dto/update-user-role.dto.ts`
- `backend/src/modules/user-role/dto/delete-user-role-query.dto.ts`
- `backend/src/modules/user-role/dto/list-user-roles-query.dto.ts`
- `backend/src/modules/user-role/dto/batch-assign-user-roles.dto.ts`
- `backend/src/modules/user-role/dto/batch-revoke-user-roles.dto.ts`
- `backend/src/modules/user-role/dto/user-role-param.dto.ts`
- `backend/src/modules/user-role/user-role.repository.ts`
- `backend/src/modules/user-role/user-role.service.ts`
- `backend/src/modules/user-role/user-role.controller.ts`
- `backend/src/modules/user-role/user-role.module.ts`
- `backend/src/modules/user-role/user-role.service.spec.ts`
- `backend/test/user-role.e2e-spec.ts`
- `docs/backend/USER_ROLE_MODULE_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_22_USER_ROLE_REPORT.md`

## 33. 修改文件

- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`

## 34. 新增依赖

无。

## 35. db:generate 结果

执行：

- `pnpm db:generate`

结果：

- 通过；
- Prisma Client v6.19.3 已生成。

## 36. build 结果

执行：

- `pnpm build`

结果：

- 通过。

## 37. typecheck 结果

执行：

- `pnpm typecheck`

结果：

- 通过。

## 38. lint 结果

执行：

- `pnpm lint`

结果：

- 通过。

## 39. unit test 结果

执行：

- `pnpm test`

结果：

- 通过；
- Test Suites：26 passed；
- Tests：266 passed。

## 40. e2e 结果

执行：

- `pnpm test:e2e`

结果：

- 未通过；
- 失败原因是 Codex 沙箱禁止本地端口监听；
- 核心错误为 `listen EPERM: operation not permitted 0.0.0.0`；
- 已保留 `backend/test/user-role.e2e-spec.ts`；
- 未删除测试；
- 未使用 `test.skip`；
- 未修改监听方式规避沙箱限制。

## 41. 前端构建结果

项目根目录执行：

- `pnpm run build`

结果：

- 通过。

## 42. Migration 是否真实执行

否。

本阶段只创建独立 migration 文件并生成 Prisma Client，未连接真实 PostgreSQL，也未伪造 migration 已执行。

## 43. 是否连接真实数据库

否。

单元测试使用 mock Repository，不连接真实 PostgreSQL。

## 44. 是否实现 Auth

否。

## 45. 是否实现 Guard

否。

## 46. 是否计算 Permission

否。

本阶段不查询 Permission、不展开 RolePermission、不计算用户最终权限集合。

## 47. 是否修改 User 业务逻辑

否。

仅在 Prisma `User` Model 中增加 `userRoles UserRole[]` 反向关系。

## 48. 是否修改 Role 业务逻辑

否。

仅在 Prisma `Role` Model 中增加 `userRoles UserRole[]` 反向关系。

## 49. 是否修改其它业务模块

否。

仅在 `AppModule` 注册 `UserRoleModule`。

## 50. 是否修改前端

否。

## 51. 是否存在密码或真实密钥

否。

UserRole Model、DTO、Service、测试和文档均未新增密码字段、Token、Cookie、SSO Ticket 或真实密钥。

## 52. 当前阻塞项

当前唯一阻塞项是 Codex 沙箱环境禁止本地端口监听，导致 e2e 测试无法在该环境完成。

在允许监听本地端口的开发环境中，需要重新执行：

- `pnpm test:e2e`

## 53. 下一阶段建议

下一阶段如果继续权限体系，可独立设计 Auth / 当前用户上下文 / Permission Guard / 最终权限计算。

不要在 UserRole 模块中混入登录、SSO、Guard 或 Permission 计算逻辑。

## 54. Stage 22 验收结论

Stage 22 UserRole Module 后端代码、Prisma Client 生成、build、typecheck、lint、单元测试和前端构建均已通过。

本阶段严格限制在 UserRole 用户角色关联模块，未实现 Auth、Guard、Permission 计算，未修改 User / Role 业务逻辑，未修改其它业务模块，未修改前端。

由于当前 Codex 沙箱 `listen EPERM`，e2e 测试需要在可监听端口的本地或 CI 环境复验。
