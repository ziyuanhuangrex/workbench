# Role Module Spec

## 1. Role 业务含义

Role 表示企业知识工作台权限体系中的角色定义，例如只读用户、资料维护人员、系统管理员。本阶段只实现角色字典本身，不实现权限、用户、角色授权、登录或认证。

## 2. code 规则

- `code` 是角色全局唯一业务编码。
- 只允许字母、数字、下划线和连字符。
- Service 保存前统一 trim 并转小写。
- 创建后不可修改。
- 即使角色软删除，`code` 也不得复用。

## 3. roleType 规则

`roleType` 使用普通字符串，不使用 Prisma enum。

允许值：

- `SYSTEM`
- `BUSINESS`
- `CUSTOM`

普通 API 创建角色时只允许：

- `BUSINESS`
- `CUSTOM`

`SYSTEM` 角色留给未来受控 seed 初始化。

## 4. isSystem 语义

`isSystem=true` 表示系统内置角色。本阶段通过 Service 和数据库 CHECK 约束保证：

- `roleType=SYSTEM` 时 `isSystem=true`
- `roleType<>SYSTEM` 时 `isSystem=false`

## 5. 普通 POST 为什么禁止创建系统角色

系统角色通常影响权限体系基础能力，例如 `viewer`、`maintainer`、`admin`。普通 API 开放创建系统角色会导致系统权限边界失控，因此本阶段不允许 POST 创建 `SYSTEM` Role，也不暴露 `isSystem` 字段。

## 6. 推荐系统角色

推荐未来通过受控 seed 初始化：

- `viewer`
- `maintainer`
- `admin`

本阶段不创建 seed，不在应用启动时自动写入数据库。

## 7. 系统角色创建方式

系统角色应由未来统一 seed 或初始化脚本创建，不应由普通业务 API 创建。执行 seed 时不得连接生产数据库，除非有明确发布流程。

## 8. 系统角色更新保护

系统角色允许更新：

- `name`
- `description`
- `sortOrder`

系统角色禁止更新：

- `code`
- `roleType`
- `isSystem`

## 9. 系统角色删除保护

系统角色不得删除。删除系统角色时返回 `CONFLICT`，message 为 `System role cannot be deleted`。

## 10. 系统角色停用保护

系统角色不允许设置 `isEnabled=false`。停用系统角色可能导致基础权限不可用，因此返回 `CONFLICT`，message 为 `System role cannot be disabled`。

## 11. 普通角色更新规则

普通角色允许：

- 更新 `name`
- 更新 `description`
- 在 `BUSINESS` 和 `CUSTOM` 之间切换 `roleType`
- 更新 `isEnabled`
- 更新 `sortOrder`

普通角色也不能修改 `code` 或 `isSystem`。

## 12. 软删除

删除角色只设置 `deletedAt`，不物理删除。默认查询只返回 `deletedAt=null` 的角色。

## 13. 乐观锁

更新和删除使用 `id + version + deletedAt=null`。成功后 `version + 1`，版本不一致返回 `VERSION_CONFLICT`。

## 14. Repository / Service / Controller 职责

- Repository：只负责 Prisma 数据访问，不抛 HTTP 异常，不记录日志，不包装响应。
- Service：负责 code 标准化、唯一性检查、系统角色保护、软删除、乐观锁、异常映射和 Logger。
- Controller：负责路由、DTO 和调用 Service。

## 15. 当前未实现 Permission

本阶段没有 Permission、RolePermission 或 ResourcePermission。

## 16. 当前未实现 UserRole 和 RolePermission

本阶段不创建 User、UserRole、RolePermission，也不实现角色授权或角色成员管理。

## 17. 未来引用检查要求

未来新增 UserRole 或 RolePermission 后，删除 Role 前需要检查是否存在有效引用。存在引用时应拒绝删除或要求先解除关联。
