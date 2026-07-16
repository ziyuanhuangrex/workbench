# User Module Spec

## 1. 模块定位

User 表示企业知识工作台中的用户基础档案。

本阶段的 User 只负责保存用户档案、部门归属、用户类型和状态，不代表已经实现登录、认证、密码体系、百度 SSO、UserRole 或权限计算。

## 2. 数据模型

Prisma Model：`User`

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

## 3. externalId

`externalId` 是未来百度 SSO 或组织账号系统中的稳定用户标识预留字段。

当前阶段不接入真实 SSO，不保存 Token、Cookie、Ticket、密码或任何密钥。`externalId` 创建后不通过普通更新接口修改。

## 4. username

`username` 是用户基础档案中的唯一账号标识字段。

规则：

- 必填；
- 创建时 trim 并统一转为小写；
- 全局唯一，包括软删除记录；
- 创建后不可修改；
- 不代表已实现密码登录。

## 5. displayName

`displayName` 用于界面展示。

规则：

- 必填；
- trim 后不能为空；
- 不要求唯一；
- 系统用户允许修改该字段。

## 6. email 和 employeeNumber

`email` 与 `employeeNumber` 均为可选字段。

规则：

- 空字符串统一转为 `null`；
- `email` 非空时 trim 并统一转为小写；
- 非空时全局唯一；
- 更新时重新校验唯一性。

## 7. User 与 Department 的关系

User 与 Department 是零或一个主要部门的关系：

- `User.departmentId` 可为空；
- `Department.users` 作为反向集合；
- 外键删除策略使用 Restrict；
- 不使用 Cascade 物理删除；
- 不创建 UserDepartment 多对多表。

本阶段只支持一个主要部门，是为了先建立企业用户档案的最小可用模型。多部门、兼职部门、组织岗位等能力应在后续组织关系阶段单独设计。

## 8. userType

`userType` 使用普通字符串，不使用 Prisma enum。

允许值：

- `INTERNAL`
- `EXTERNAL`
- `SERVICE`

本阶段只保存用户类型，不实现不同登录方式。

系统用户不允许通过普通更新接口修改 `userType`。

## 9. status

`status` 使用普通字符串。

允许值：

- `ACTIVE`
- `DISABLED`
- `LOCKED`

普通创建接口默认 `ACTIVE`，并且不允许普通 API 创建 `LOCKED` 用户。状态调整接口支持 `ACTIVE`、`DISABLED`、`LOCKED`。

状态变更当前只保存档案状态，不影响登录，因为 Auth 尚未开发。

## 10. isSystem

`isSystem` 表示系统服务或内置用户。

规则：

- 普通 `POST /users` 不接收 `isSystem`；
- 创建时固定 `isSystem=false`；
- 系统用户未来由 seed、初始化脚本或内部身份同步适配器创建；
- 本阶段不创建 seed。

## 11. 系统用户保护

对于 `isSystem=true` 的用户：

允许修改：

- `displayName`
- `email`
- `phone`
- `departmentId`

禁止：

- 删除；
- 设置状态为 `DISABLED` 或 `LOCKED`；
- 修改 `userType`；
- 修改 `username`；
- 修改 `externalId`；
- 修改 `isSystem`。

系统用户删除返回 `CONFLICT`，message 为 `System user cannot be deleted`。

系统用户停用或锁定返回 `CONFLICT`，message 为 `System user cannot be disabled`。

## 12. 部门调整

接口：

- `PATCH /api/v1/users/:id/department`

规则：

- `departmentId=null` 表示解除部门归属；
- 非空时必须是未软删除 Department；
- 使用 `version` 乐观锁；
- 成功后 `version+1`。

## 13. 状态调整

接口：

- `PATCH /api/v1/users/:id/status`

规则：

- 使用 `version` 乐观锁；
- 普通用户可切换 `ACTIVE`、`DISABLED`、`LOCKED`；
- 系统用户不能被停用或锁定；
- 本阶段不实现自动锁定、解锁流程或登录状态联动。

## 14. 软删除

删除 User 执行软删除：

- 设置 `deletedAt`；
- `version+1`；
- 默认查询排除 `deletedAt` 非空记录；
- 不物理删除数据。

系统用户禁止删除。

## 15. 乐观锁

以下写操作均使用 `version`：

- 普通更新；
- 部门调整；
- 状态调整；
- 删除。

版本不匹配返回 `VERSION_CONFLICT`。

## 16. API

当前 API：

- `GET /api/v1/users`
- `GET /api/v1/users/:id`
- `POST /api/v1/users`
- `PUT /api/v1/users/:id`
- `PATCH /api/v1/users/:id/department`
- `PATCH /api/v1/users/:id/status`
- `DELETE /api/v1/users/:id?version=<number>`

本阶段不实现：

- `/users/:id/roles`
- UserRole；
- 登录；
- 当前用户信息 `/me`；
- 重置密码；
- 修改密码；
- 权限查询。

## 17. Repository / Service / Controller 职责

Repository：

- 只负责 Prisma 数据访问；
- 不记录日志；
- 不抛 HTTP 异常；
- 不包装统一响应；
- 不查询 Role 或 Permission。

Service：

- 字段标准化；
- 唯一性校验；
- Department 有效性校验；
- User CRUD；
- 系统用户保护；
- 软删除；
- 乐观锁；
- Logger。

Controller：

- 绑定路由；
- 接收 DTO；
- 调用 Service；
- 复用全局 Validation、Response、Exception 和 RequestId。

## 18. 当前未实现

本阶段明确不实现：

- UserRole；
- 用户角色分配；
- Auth；
- JWT；
- Session；
- 百度 SSO；
- Permission Guard；
- 当前用户上下文；
- 当前用户权限计算；
- 密码字段；
- 密码哈希；
- Favorite / RecentUsage 的 `userKey` 迁移。

## 19. Favorite 和 RecentUsage

Favorite 与 RecentUsage 仍然沿用开发阶段临时 `userKey`。

User 模块不会修改 Favorite、RecentUsage 的现有行为。未来接入真实认证后，应单独设计 `userKey` 到 User 身份上下文的迁移方案。

## 20. 未来身份迁移注意事项

未来接入百度 SSO 或企业身份系统时：

- `externalId` 可用于保存外部身份系统稳定 ID；
- 不应把 Token、Ticket、Cookie 或密钥保存到 User 表；
- `lastLoginAt` 应由认证模块更新；
- UserRole、权限计算和 Guard 应作为独立阶段开发；
- Favorite / RecentUsage 的 `userKey` 迁移应有兼容策略，避免历史数据丢失。
