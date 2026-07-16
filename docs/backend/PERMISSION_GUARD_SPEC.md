# Permission Guard Spec

## 1. Authentication 与 Authorization 的边界

Authentication 负责确认“当前请求是谁发起的”。

Authorization 负责判断“当前用户是否有权执行当前接口”。

Stage 24 不修改 AuthenticationGuard 的职责。AuthenticationGuard 仍然只做身份解析，不查询 UserRole、Role、RolePermission 或 Permission。

PermissionGuard 只在认证完成后读取 `request.currentUser`，并基于当前用户计算最终权限集合。

## 2. PermissionGuard 执行流程

执行顺序：

1. AuthenticationGuard
2. PermissionGuard
3. Controller

PermissionGuard 流程：

1. 读取 `@Public()` metadata；
2. Public 路由直接放行；
3. 读取 `@RequirePermissions()` metadata；
4. 未声明权限则直接放行；
5. 检查 `request.currentUser`；
6. 缺少 CurrentUser 返回 `UNAUTHORIZED`；
7. 调用 EffectivePermissionService；
8. 根据 ANY / ALL 匹配；
9. 成功放行；
10. 失败返回 `FORBIDDEN`。

## 3. 最终权限计算链路

最终权限计算链路：

```text
User
→ UserRole
→ Role
→ RolePermission
→ Permission
```

最终返回权限 code 集合，不返回完整 Prisma Permission 对象。

## 4. ANY / ALL 语义

`PermissionMatchMode.ALL`：

- 用户必须拥有声明权限中的全部权限。

`PermissionMatchMode.ANY`：

- 用户拥有声明权限中的任意一个即可通过。

`@RequirePermissions()` 默认模式为 `ALL`。

## 5. Public 路由行为

`@Public()` 优先。

Public 路由会跳过 AuthenticationGuard，也会被 PermissionGuard 直接放行。

如果 Public 路由错误声明了 `@RequirePermissions()`，本阶段规定 Public 优先，避免公开接口因缺少 CurrentUser 返回 401 或 403。

## 6. 未声明权限路由行为

本阶段采用渐进式迁移策略。

未声明 `@RequirePermissions()` 的路由直接放行，不做权限判断。

未来可以切换为“默认拒绝、显式声明”的严格模式，但本阶段不实施。

## 7. 软删除和状态过滤规则

UserRole：

- 软删除忽略；
- 已过期忽略；
- 只计算当前 userId 的关系。

Role：

- 软删除忽略；
- `isEnabled=false` 忽略；
- `isSystem` 不代表自动拥有全部权限。

RolePermission：

- 软删除忽略；
- 只通过有效 Role 纳入计算。

Permission：

- 软删除忽略；
- `isEnabled=false` 忽略；
- code 为空或空白时忽略。

## 8. 为什么不用 role name 判断管理员

本阶段不使用 role name、username、固定 UUID 或 `isSystem` 判断超级管理员。

原因：

- 角色名可变且可能重复语义；
- 固定用户名会形成隐式后门；
- `isSystem` 只是系统内置数据属性，不等于超级权限；
- 所有权限应来自 UserRole → RolePermission → Permission 的数据关系。

## 9. 为什么不把权限加入 CurrentUser

CurrentUser 是 Stage 23 定义的稳定身份结构。

权限属于 Authorization 领域，可能频繁变化。

本阶段不向 CurrentUser 添加 roles 或 permissions，避免身份对象膨胀，也避免把权限误暴露给前端。

## 10. 为什么本阶段不做数据范围权限

本阶段只做接口级 Permission code 精确匹配。

不实现：

- 部门数据范围；
- 只能看自己部门；
- 只能修改自己创建的数据；
- 字段级权限；
- 行级权限；
- ABAC。

这些能力需要单独设计数据模型和查询策略，不能混入 PermissionGuard 基础阶段。

## 11. 为什么本阶段不引入 Redis

本阶段优先保证权限计算正确性。

暂不引入 Redis 或分布式缓存，避免多实例缓存一致性、失效策略和权限变更即时性问题。

当前仅保留 EffectivePermissionCache 接口边界，默认实现为 Noop。

## 12. 示范接入范围

本阶段只将以下模块接入权限保护：

- PermissionController
- RolePermissionController

其它 Stage 1-23 业务 Controller 仍暂时 Public，避免一次性收紧全部 API。

## 13. 下一阶段建议

后续可以继续：

- 引入权限 seed；
- 扩展 UserRole / RolePermission 管理端；
- 开发真实 Permission Guard 全量接入计划；
- 单独设计数据范围权限；
- 接入百度 SSO 后继续沿用 CurrentUser。
