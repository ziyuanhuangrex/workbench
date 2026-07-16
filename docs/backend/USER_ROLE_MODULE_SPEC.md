# User Role Module Spec

## 1. 模块定位

UserRole 表示某个 User 被分配了某个 Role，是用户与角色之间的授权关联模块。

本阶段只实现用户角色关联，不实现登录、JWT、百度 SSO、Permission Guard、当前用户上下文或最终权限计算。

## 2. User 与 Role 多对多关系

UserRole 是 User 与 Role 的显式关联表。

关系：

- `User.userRoles`
- `Role.userRoles`
- `UserRole.user`
- `UserRole.role`

外键使用 Restrict，不使用 Cascade 物理删除。删除 UserRole 不会删除 User 或 Role。

## 3. 为什么不直接在 User 保存 roleIds

不直接在 User 保存 `roleIds`，原因：

- 需要数据库外键约束；
- 需要记录分配人、备注、过期时间；
- 需要支持软删除、恢复和乐观锁；
- 需要支持同一用户角色关系的审计式演进；
- 后续 UserRole 可以独立扩展，而不污染 User 基础档案。

## 4. partial unique index

同一 User 与 Role 最多只能存在一个未软删除关联。

数据库使用 PostgreSQL partial unique index：

```sql
CREATE UNIQUE INDEX "user_roles_active_user_role_unique_idx"
ON "user_roles"("userId", "roleId")
WHERE "deletedAt" IS NULL;
```

该索引允许历史软删除关系保留，同时阻止重复有效关系。

## 5. assignedBy

`assignedBy` 是当前尚未实现认证时的临时操作主体标识。

当前由请求传入并保存到数据库。未来接入认证后，应由请求身份上下文提供，不再允许客户端任意传入。

`assignedBy` 不保存 Token、Cookie、Session、密码或 SSO Ticket。

日志中不记录 `assignedBy` 明文，只记录 `assignedByHash`。

## 6. expiresAt

`expiresAt` 是可选过期时间。

规则：

- `null` 表示长期有效；
- 非空时必须晚于当前时间；
- 本阶段只保存过期时间；
- 不实现定时任务；
- 不自动软删除过期关系。

如果需要立即撤销角色，应使用 DELETE 或批量撤销接口，而不是传入过去的 `expiresAt`。

## 7. 过期关系与软删除的区别

过期关系：

- `deletedAt=null`；
- `expiresAt<=now`；
- 单条详情仍可返回；
- `expired=true`；
- 当前有效角色查询会过滤。

软删除关系：

- `deletedAt` 非空；
- 默认列表和详情不返回；
- 可以在重新分配时恢复原记录。

## 8. 重复分配幂等

如果同一 User 与 Role 已存在有效 UserRole：

- 直接返回现有关联；
- 不创建新记录；
- 不增加 `version`；
- 不返回 `CONFLICT`。

## 9. 恢复分配规则

如果同一 User 与 Role 存在已软删除历史 UserRole：

- 恢复原记录；
- 保留原 `id`；
- `deletedAt=null`；
- 更新 `assignedBy`；
- 更新 `note`；
- 更新 `expiresAt`；
- `version+1`。

## 10. P2002 并发处理

单条分配创建时如果遇到 Prisma P2002：

- 重新查询当前有效 UserRole；
- 若存在，按幂等成功返回；
- 若仍不存在，返回安全内部错误；
- 不向客户端暴露 Prisma 原始错误。

## 11. 单条分配

接口：

- `POST /api/v1/user-roles`

分配前必须验证：

- User 存在且未软删除；
- User `status=ACTIVE`；
- Role 存在且未软删除；
- Role `isEnabled=true`；
- `expiresAt` 为空或晚于当前时间。

User 为 `DISABLED` 返回 `CONFLICT`，message 为 `User is disabled`。

User 为 `LOCKED` 返回 `CONFLICT`，message 为 `User is locked`。

Role 停用返回 `CONFLICT`，message 为 `Role is disabled`。

## 12. 批量分配事务

接口：

- `POST /api/v1/user-roles/batch-assign`

批量分配使用单一事务。

规则：

- 校验 User 存在且为 `ACTIVE`；
- roleIds 去重；
- 一次查询全部 Role；
- 任意 Role 缺失或已软删除时整批失败；
- 任意 Role 停用时整批失败；
- 已有效关系保持不变；
- 已软删除关系恢复；
- 不存在关系创建。

## 13. 批量分配全成全败

批量分配中只要存在无效 Role：

- 整批失败；
- 不创建；
- 不恢复；
- 不允许部分成功。

返回统计：

- `requestedCount`
- `existingCount`
- `restoredCount`
- `createdCount`
- `items`

## 14. 批量撤销事务

接口：

- `POST /api/v1/user-roles/batch-revoke`

批量撤销使用单一事务。

规则：

- 只要求 User 存在且未软删除；
- DISABLED / LOCKED User 仍可撤销角色；
- roleIds 去重；
- 只软删除当前有效关系；
- 未分配 Role 忽略；
- 每条撤销关系 `version+1`。

## 15. 当前有效角色查询

接口：

- `GET /api/v1/user-roles/users/:userId/roles`

仅返回：

- UserRole 未软删除；
- 未过期；
- User 未软删除且 `status=ACTIVE`；
- Role 未软删除且 `isEnabled=true`。

如果 User 不存在返回 `NOT_FOUND`。

如果 User 为 DISABLED 或 LOCKED，返回用户摘要和空角色列表，不抛 `CONFLICT`。

该接口不计算 Permission。

## 16. 角色当前用户查询

接口：

- `GET /api/v1/user-roles/roles/:roleId/users`

仅返回：

- UserRole 未软删除；
- 未过期；
- User 未软删除且 `status=ACTIVE`；
- Role 未软删除且 `isEnabled=true`。

如果 Role 不存在返回 `NOT_FOUND`。

如果 Role 停用，返回角色摘要和空用户列表。

## 17. 单条撤销乐观锁

接口：

- `DELETE /api/v1/user-roles/:id?version=<number>`

行为：

- 软删除 UserRole；
- `version+1`；
- 不删除 User；
- 不删除 Role。

version 不匹配返回 `VERSION_CONFLICT`。

## 18. 日志脱敏

日志记录：

- 单条分配创建；
- 分配恢复；
- 重复分配幂等；
- 批量分配结果；
- UserRole 更新；
- 单条撤销；
- 批量撤销结果。

日志中不记录：

- `assignedBy` 明文；
- email；
- phone；
- employeeNumber；
- externalId；
- Token；
- Cookie；
- Authorization；
- 密码；
- 数据库连接信息；
- 密钥。

`assignedBy` 使用 SHA-256 后截取前 12 位作为 `assignedByHash`。

## 19. 删除关联不删除 User 或 Role

UserRole 是授权关系。

撤销角色只软删除 UserRole，不删除 User 或 Role，不改变 User 或 Role 的业务状态。

## 20. 当前未实现 Permission 计算

本阶段不查询 Permission、不展开 RolePermission、不计算用户最终权限集合。

用户权限计算应在认证和权限 Guard 阶段单独实现。

## 21. 当前未实现 Guard 与认证

本阶段明确不实现：

- Auth；
- JWT；
- Session；
- 百度 SSO；
- 当前用户上下文；
- Permission Guard；
- Permission Decorator；
- 登录接口；
- 登出接口；
- Favorite / RecentUsage 的 `userKey` 迁移。
