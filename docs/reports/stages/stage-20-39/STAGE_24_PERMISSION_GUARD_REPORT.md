# Stage 24 Permission Guard Report

## 1. 本阶段目标

本阶段在 Stage 23 Authentication Foundation 之上建立授权基础能力，解决“当前用户是否有权执行当前接口”的问题。

本阶段只实现权限声明、最终权限计算、PermissionGuard、`@RequirePermissions()`、ANY / ALL 匹配和少量示范接口接入。

## 2. Authentication 与 Authorization 的边界

AuthenticationGuard 仍然只负责身份认证：

- 判断是否需要认证；
- 调用 AuthIdentityProvider；
- 映射数据库 User；
- 挂载 `request.currentUser`。

PermissionGuard 只负责授权：

- 读取权限 metadata；
- 调用 EffectivePermissionService；
- 判断权限是否满足；
- 无权限返回 `FORBIDDEN`。

## 3. 新增 Module

新增 `AuthorizationModule`。

职责：

- 注册 EffectivePermissionRepository；
- 注册 EffectivePermissionService；
- 注册 NoopEffectivePermissionCache；
- 注册全局 PermissionGuard。

## 4. 新增 Decorator

新增 `@RequirePermissions()`。

示例：

```ts
@RequirePermissions({
  permissions: [PERMISSIONS.PERMISSION.READ],
})
```

默认匹配模式为 `ALL`。

## 5. 新增 Guard

新增 `PermissionGuard`。

该 Guard 注册为全局 Guard，并在 AuthModule 后导入，确保执行顺序为：

```text
AuthenticationGuard
→ PermissionGuard
→ Controller
```

## 6. 最终权限计算流程

权限计算链路：

```text
User
→ UserRole
→ Role
→ RolePermission
→ Permission
```

最终返回 `ReadonlySet<string>` 权限 code 集合。

## 7. UserRole 过滤规则

只计算：

- `deletedAt=null`；
- `expiresAt=null` 或 `expiresAt>now`；
- `userId` 匹配当前用户；
- 关联 User 未软删除且 `status=ACTIVE`。

已软删除或过期 UserRole 被忽略。

## 8. Role 过滤规则

只计算：

- Role 未软删除；
- `isEnabled=true`。

不使用 role name、固定 UUID 或 `isSystem` 判断超级管理员。

## 9. RolePermission 过滤规则

只计算：

- RolePermission 未软删除；
- 关联 Role 有效；
- 关联 Permission 有效。

重复关联最终通过 Set 去重。

## 10. Permission 过滤规则

只返回：

- Permission 未软删除；
- `isEnabled=true`；
- code 非空。

最终只返回 code，不返回完整 Prisma Permission 对象。

## 11. ANY / ALL 匹配逻辑

`ALL`：

- 用户必须拥有声明权限中的全部权限。

`ANY`：

- 用户拥有声明权限中的任意一个即可通过。

空 required permissions 视为通过。

## 12. Public 路由行为

`@Public()` 优先。

Public 路由跳过 AuthenticationGuard，也被 PermissionGuard 直接放行。

## 13. 未声明权限路由行为

未声明 `@RequirePermissions()` 的路由直接放行。

这是本阶段渐进式迁移策略，避免 Stage 1-23 旧接口突然全部变为受保护接口。

## 14. 是否修改 CurrentUser

否。

未向 CurrentUser 添加 roles、permissions、roleIds 或 permissionIds。

## 15. 是否将权限挂载到 Request

否。

本阶段未新增 request.authorizationContext，也未把权限集合挂到 request。

## 16. 是否引入缓存

只保留缓存接口边界。

新增 `EffectivePermissionCache` 和 `NoopEffectivePermissionCache`。

默认不缓存。

## 17. 是否引入 Redis

否。

未安装 Redis 依赖，未实现分布式缓存。

## 18. 哪些 Controller 接入了示范权限

本阶段示范接入：

- PermissionController
- RolePermissionController

权限 code：

- `permission:read`
- `permission:create`
- `permission:update`
- `permission:delete`
- `role-permission:read`
- `role-permission:create`
- `role-permission:update`
- `role-permission:delete`

其它业务 Controller 暂时保持 Public。

## 19. 创建文件列表

- `backend/src/modules/authorization/authorization.module.ts`
- `backend/src/modules/authorization/authorization.constants.ts`
- `backend/src/modules/authorization/permission-match-mode.enum.ts`
- `backend/src/modules/authorization/permission-matcher.ts`
- `backend/src/modules/authorization/decorators/require-permissions.decorator.ts`
- `backend/src/modules/authorization/guards/permission.guard.ts`
- `backend/src/modules/authorization/interfaces/required-permissions.interface.ts`
- `backend/src/modules/authorization/interfaces/effective-permission-cache.interface.ts`
- `backend/src/modules/authorization/effective-permission.repository.ts`
- `backend/src/modules/authorization/effective-permission.service.ts`
- `backend/src/modules/authorization/noop-effective-permission.cache.ts`
- `backend/src/modules/authorization/permission-matcher.spec.ts`
- `backend/src/modules/authorization/effective-permission.repository.spec.ts`
- `backend/src/modules/authorization/effective-permission.service.spec.ts`
- `backend/src/modules/authorization/guards/permission.guard.spec.ts`
- `backend/test/permission-guard.e2e-spec.ts`
- `docs/backend/PERMISSION_GUARD_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_24_PERMISSION_GUARD_REPORT.md`

## 20. 修改文件列表

- `backend/src/app.module.ts`
- `backend/src/modules/permission/permission.controller.ts`
- `backend/src/modules/role-permission/role-permission.controller.ts`

## 21. 新增依赖

无。

## 22. 是否修改 Prisma Model

否。

## 23. 是否创建 Migration

否。

## 24. 是否修改 seed

否。

本阶段不自动创建 Permission 数据，不修改生产数据。

## 25. db:generate 结果

执行：

- `pnpm db:generate`

结果：

- 通过；
- Prisma Client v6.19.3 已生成。

## 26. build 结果

执行：

- `pnpm build`

结果：

- 通过。

## 27. typecheck 结果

执行：

- `pnpm typecheck`

结果：

- 通过。

## 28. lint 结果

执行：

- `pnpm lint`

结果：

- 通过。

## 29. unit test 结果

执行：

- `pnpm test`

结果：

- 通过；
- Test Suites：31 passed；
- Tests：296 passed。

## 30. e2e 结果

执行：

- `pnpm test:e2e`

结果：

- 未通过；
- 失败原因是 Codex 沙箱禁止本地端口监听；
- 核心错误为 `listen EPERM: operation not permitted 0.0.0.0`；
- 已保留 `backend/test/permission-guard.e2e-spec.ts`；
- 未删除测试；
- 未使用 `test.skip`；
- 未修改监听方式规避沙箱限制。

## 31. 前端构建结果

项目根目录执行：

- `pnpm run build`

结果：

- 通过。

## 32. 是否实现真实百度 SSO

否。

## 33. 是否实现 JWT / Session

否。

## 34. 是否实现数据范围权限

否。

未实现部门数据范围、行级权限、字段级权限或 ABAC。

## 35. 是否修改 Favorite / RecentUsage

否。

Favorite / RecentUsage 仍沿用开发阶段 `userKey`。

## 36. 当前阻塞项

当前唯一阻塞项是 Codex 沙箱环境禁止本地端口监听，导致 e2e 测试无法在该环境完成。

在允许监听本地端口的开发环境中，需要重新执行：

- `pnpm test:e2e`

## 37. 下一阶段建议

下一阶段建议：

- 增加权限 seed；
- 为 Permission / RolePermission e2e 准备授权测试用户；
- 逐步将更多业务 Controller 从 Public 迁移到 RequirePermissions；
- 单独设计数据范围权限；
- 后续接入百度 SSO 时继续复用 CurrentUser。

## 38. Stage 24 验收结论

Stage 24 Permission Guard 与最终权限计算基础已完成。

已实现：

- 权限常量；
- `@RequirePermissions()`；
- ANY / ALL 匹配；
- EffectivePermissionRepository；
- EffectivePermissionService；
- PermissionGuard；
- 示范接口权限保护；
- 单元测试；
- e2e 测试文件；
- 设计文档与阶段报告。

本阶段未修改 Prisma Model，未创建 Migration，未接入真实百度 SSO，未实现 JWT / Session，未实现数据范围权限，未修改前端。

db:generate、build、typecheck、lint、unit test 和前端构建均通过。e2e 需在允许本地端口监听的环境复验。
