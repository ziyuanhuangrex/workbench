# Permission Module Spec

## 1. Permission 的业务含义

Permission 表示系统中可被角色授予的稳定权限定义，例如 `knowledge-package:view`、`file:download`、`role:manage`。本阶段只实现权限定义本身，不实现角色授权、用户授权、Guard 或认证。

## 2. code 自动生成规则

- `code` 不由客户端传入。
- Service 根据标准化后的 `module` 和 `action` 自动生成：`code = module + ":" + action`。
- 示例：`module=knowledge-package`、`action=view`，生成 `knowledge-package:view`。
- `code` 创建后不可修改。
- `code` 软删除后也不得复用。

## 3. module 和 action 规则

- `module` 表示权限所属模块。
- `action` 表示权限动作。
- 两者都使用普通字符串，不创建额外实体。
- Service 保存前统一 trim 并转小写。
- 允许字符：字母、数字、下划线、连字符。
- `module + action` 全局唯一。

## 4. scope 规则

`scope` 表示权限作用范围。本阶段只保存定义，不实现数据范围过滤。

允许值：

- `GLOBAL`
- `DEPARTMENT`
- `SELF`
- `RESOURCE`

默认值为 `GLOBAL`。

## 5. permissionType 规则

`permissionType` 表示权限类型。本阶段只保存定义，不实现前端菜单权限或数据过滤。

允许值：

- `API`
- `MENU`
- `BUTTON`
- `DATA`

默认值为 `API`。

## 6. isSystem 语义

`isSystem=true` 表示平台内置权限。系统权限受到修改和删除保护。

## 7. 普通 API 禁止创建系统权限

普通 `POST /permissions` 不暴露 `isSystem` 字段，也不允许客户端传 `code`。创建记录固定 `isSystem=false`。

## 8. 系统权限未来初始化方式

系统权限应由未来 seed、受控 migration seed 或企业初始化脚本创建。本阶段不自动插入权限数据，不在应用启动时 seed。

## 9. 系统权限更新保护

系统权限允许更新：

- `name`
- `description`
- `sortOrder`

系统权限禁止更新：

- `code`
- `module`
- `action`
- `scope`
- `permissionType`
- `isSystem`

## 10. 系统权限删除保护

系统权限不得删除。删除系统权限时返回 `CONFLICT`，message 为 `System permission cannot be deleted`。

## 11. 系统权限停用保护

系统权限不允许设置 `isEnabled=false`。停用系统权限可能导致基础权限定义不可用，因此返回 `CONFLICT`，message 为 `System permission cannot be disabled`。

## 12. 普通权限更新规则

普通权限允许：

- 更新 `name`
- 更新 `description`
- 更新 `scope`
- 更新 `permissionType`
- 更新 `isEnabled`
- 更新 `sortOrder`

普通权限也不能修改 `code`、`module`、`action` 或 `isSystem`。

## 13. 软删除

删除权限只设置 `deletedAt`，不物理删除。默认查询只返回 `deletedAt=null` 的权限。

## 14. 乐观锁

更新和删除使用 `id + version + deletedAt=null`。成功后 `version + 1`，版本不一致返回 `VERSION_CONFLICT`。

## 15. Repository / Service / Controller 职责

- Repository：只负责 Prisma 数据访问，不抛 HTTP 异常，不记录日志，不包装响应。
- Service：负责 module/action 标准化、code 自动生成、唯一性检查、系统权限保护、软删除、乐观锁、异常映射和 Logger。
- Controller：负责路由、DTO 和调用 Service。

## 16. 当前未实现 RolePermission

本阶段没有 RolePermission，也没有角色授权、权限撤销或角色权限查询接口。

## 17. 当前未实现权限 Guard

本阶段没有 Permission Guard、Permission Decorator、当前用户上下文、JWT、Session 或百度 SSO。

## 18. 未来删除引用检查要求

未来新增 RolePermission 后，删除 Permission 前必须检查是否被有效角色引用。存在引用时应拒绝删除或要求先解除关联。
