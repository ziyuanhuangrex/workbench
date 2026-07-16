# Role Permission Module Spec

## 1. 模块定位

RolePermission 表示某个 Role 拥有某个 Permission，是角色权限授权关系模块。

本阶段只实现角色与权限定义之间的关联，不实现 User、UserRole、登录认证、当前用户上下文、Permission Guard 或权限计算。

## 2. 数据模型

Prisma Model：`RolePermission`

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

## 3. 关系

- `RolePermission.roleId` 关联 `Role.id`
- `RolePermission.permissionId` 关联 `Permission.id`
- `Role.rolePermissions` 作为反向集合
- `Permission.rolePermissions` 作为反向集合

外键删除策略使用 `Restrict`，删除 RolePermission 不会删除 Role 或 Permission。

## 4. 唯一性

同一个未软删除 Role 和 Permission 最多只能存在一条有效关联。

数据库使用 PostgreSQL partial unique index：

```sql
CREATE UNIQUE INDEX "role_permissions_active_role_permission_unique_idx"
ON "role_permissions"("roleId", "permissionId")
WHERE "deletedAt" IS NULL;
```

## 5. 授权规则

授权前必须验证：

- Role 存在；
- Role 未软删除；
- Role `isEnabled=true`；
- Permission 存在；
- Permission 未软删除；
- Permission `isEnabled=true`。

状态错误语义：

- Role 不存在或已软删除：`NOT_FOUND`，message 为 `Role not found`；
- Role 存在但停用：`CONFLICT`，message 为 `Role is disabled`；
- Permission 不存在或已软删除：`NOT_FOUND`，message 为 `Permission not found`；
- Permission 存在但停用：`CONFLICT`，message 为 `Permission is disabled`。

`grantedBy` 是开发阶段临时操作主体标识，未来认证接入后应由请求上下文提供。

## 6. 重复授权

重复授权采用幂等处理：

- 已存在有效关联：直接返回现有关联；
- 存在软删除历史关联：恢复该关联，并更新 `grantedBy`、`note`、`deletedAt=null`、`version+1`；
- 并发唯一约束冲突：回查有效关联，存在则返回。

## 7. 撤销授权

撤销授权执行软删除：

- 设置 `deletedAt`
- `version+1`
- 不物理删除 RolePermission
- 不删除 Role
- 不删除 Permission

撤销需要携带 `version`，用于乐观锁。

## 8. 批量操作

支持：

- 批量授予权限；
- 批量撤销权限。

批量授予会复用单条授权规则和幂等处理。批量撤销按每条关联的 `id + version` 执行乐观锁软删除。

批量授予规则：

- 使用单一事务；
- 先校验 Role；
- 对 `permissionIds` 去重；
- 一次查询全部未软删除 Permission；
- 任意 Permission 缺失或已软删除时整批返回 `NOT_FOUND`；
- 任意 Permission 停用时整批返回 `CONFLICT`；
- 只有全部 Permission 有效后，才执行保留已有关系、恢复历史关系或创建新关系；
- 返回 `existingCount`、`restoredCount`、`createdCount`。

批量撤销规则：

- 请求体使用 `roleId + permissionIds`；
- 使用单一事务；
- 校验 Role 存在且未软删除；
- 对 `permissionIds` 去重；
- 查询该 Role 当前有效 RolePermission；
- 只软删除匹配的有效关系；
- 未授权的 `permissionId` 忽略；
- 每条被软删除关系执行 `version+1`；
- 返回 `requestedCount`、`revokedCount`、`notAssignedCount`。

## 9. API

当前 API：

- `GET /api/v1/role-permissions`
- `GET /api/v1/role-permissions/:id`
- `GET /api/v1/role-permissions/roles/:roleId/permissions`
- `GET /api/v1/role-permissions/permissions/:permissionId/roles`
- `POST /api/v1/role-permissions`
- `POST /api/v1/role-permissions/batch-grant`
- `POST /api/v1/role-permissions/batch-revoke`
- `PUT /api/v1/role-permissions/:id`
- `DELETE /api/v1/role-permissions/:id?version=<number>`

## 10. 当前未实现

本阶段明确不实现：

- User
- UserRole
- Department 与 Role 关联
- Permission Guard
- Permission Decorator
- 当前用户上下文
- 当前用户权限查询
- JWT
- Session
- 百度 SSO
- 登录接口

## 11. 下一阶段建议

如果进入用户授权体系，应单独设计 User / UserRole / Auth / Guard 阶段，不要在 RolePermission 模块中混入认证和鉴权执行逻辑。
