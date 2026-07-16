# Permission Catalog

## 目标

Stage 25 将权限目录、种子数据和业务 Controller 权限接入打通。权限 code 统一采用：

```text
resource:action
```

规范：

- resource 使用小写英文和 kebab-case。
- action 使用稳定动词，例如 read / create / update / delete / execute。
- 不使用 `*` 或 `*:*`。
- 不使用数据库 UUID。
- 不包含角色名称。
- 不在 Controller 中临时拼接权限字符串。

权限目录的单一事实来源位于：

```text
backend/src/modules/authorization/permission-catalog.ts
```

`PERMISSIONS` 仍通过 `authorization.constants.ts` 对外导出，避免破坏现有导入方式。

## 权限总览

当前共 63 个权限。

### 组织与权限管理

| Code | 名称 | 说明 |
| --- | --- | --- |
| department:read | 查看部门 | 查看部门列表、详情、树结构 |
| department:create | 创建部门 | 创建部门 |
| department:update | 更新部门 | 更新部门、移动部门 |
| department:delete | 删除部门 | 软删除部门 |
| role:read | 查看角色 | 查看角色列表与详情 |
| role:create | 创建角色 | 创建角色 |
| role:update | 更新角色 | 更新角色 |
| role:delete | 删除角色 | 软删除角色 |
| permission:read | 查看权限 | 查看权限列表与详情 |
| permission:create | 创建权限 | 创建权限 |
| permission:update | 更新权限 | 更新权限 |
| permission:delete | 删除权限 | 软删除权限 |
| role-permission:read | 查看角色权限 | 查看角色权限关系 |
| role-permission:create | 创建角色权限 | 授予角色权限、批量授予 |
| role-permission:update | 更新角色权限 | 更新授权备注 |
| role-permission:delete | 删除角色权限 | 撤销角色权限、批量撤销 |
| user:read | 查看用户 | 查看用户列表与详情 |
| user:create | 创建用户 | 创建用户 |
| user:update | 更新用户 | 更新用户、部门、状态 |
| user:delete | 删除用户 | 软删除用户 |
| user-role:read | 查看用户角色 | 查看用户角色关系 |
| user-role:create | 创建用户角色 | 分配角色、批量分配 |
| user-role:update | 更新用户角色 | 更新用户角色关系 |
| user-role:delete | 删除用户角色 | 撤销角色、批量撤销 |

### 业务配置数据

| Code | 名称 | 说明 |
| --- | --- | --- |
| business-scene:read | 查看业务场景 | 查看业务场景列表与详情 |
| business-scene:create | 创建业务场景 | 创建业务场景 |
| business-scene:update | 更新业务场景 | 更新业务场景 |
| business-scene:delete | 删除业务场景 | 软删除业务场景 |
| business-stage:read | 查看业务阶段 | 查看业务阶段列表与详情 |
| business-stage:create | 创建业务阶段 | 创建业务阶段 |
| business-stage:update | 更新业务阶段 | 更新业务阶段 |
| business-stage:delete | 删除业务阶段 | 软删除业务阶段 |
| product:read | 查看产品 | 查看产品列表与详情 |
| product:create | 创建产品 | 创建产品 |
| product:update | 更新产品 | 更新产品 |
| product:delete | 删除产品 | 软删除产品 |
| material-type:read | 查看材料类型 | 查看材料类型列表与详情 |
| material-type:create | 创建材料类型 | 创建材料类型 |
| material-type:update | 更新材料类型 | 更新材料类型 |
| material-type:delete | 删除材料类型 | 软删除材料类型 |

### 知识资产

| Code | 名称 | 说明 |
| --- | --- | --- |
| knowledge-package:read | 查看知识包 | 查看知识包列表与详情 |
| knowledge-package:create | 创建知识包 | 创建知识包 |
| knowledge-package:update | 更新知识包 | 更新知识包 |
| knowledge-package:delete | 删除知识包 | 软删除知识包 |
| file-asset:read | 查看文件资产 | 查看文件资产列表与详情 |
| file-asset:create | 创建文件资产 | 创建文件资产元数据 |
| file-asset:update | 更新文件资产 | 更新文件资产元数据 |
| file-asset:delete | 删除文件资产 | 软删除文件资产 |
| file-version:read | 查看文件版本 | 查看文件版本列表与详情 |
| file-version:create | 创建文件版本 | 创建文件版本元数据 |
| file-version:update | 更新文件版本 | 更新文件版本、设置当前版本 |
| file-version:delete | 删除文件版本 | 软删除文件版本 |
| package-file:read | 查看包内文件 | 查看知识包文件关系 |
| package-file:create | 创建包内文件 | 添加文件资产到知识包 |
| package-file:update | 更新包内文件 | 更新展示名称、备注、排序 |
| package-file:delete | 删除包内文件 | 从知识包移除文件关系 |

### 用户行为与搜索

| Code | 名称 | 说明 |
| --- | --- | --- |
| favorite:read | 查看收藏 | 查看收藏列表、详情、状态 |
| favorite:create | 创建收藏 | 收藏知识包 |
| favorite:delete | 删除收藏 | 取消收藏 |
| recent-usage:read | 查看最近使用 | 查看最近使用列表与详情 |
| recent-usage:create | 创建最近使用 | 记录最近使用 |
| recent-usage:delete | 删除最近使用 | 清除最近使用 |
| search:execute | 执行统一检索 | 执行知识包搜索 |

## Controller 接入

以下 Controller 已接入 `@RequirePermissions()`：

- BusinessSceneController
- BusinessStageController
- ProductController
- MaterialTypeController
- KnowledgePackageController
- FileAssetController
- FileVersionController
- PackageFileController
- SearchController
- FavoriteController
- RecentUsageController
- DepartmentController
- RoleController
- PermissionController
- RolePermissionController
- UserController
- UserRoleController

仍保持 Public：

- `GET /health`
- `GET /api/v1/system/ping`
- `GET /api/v1/system/pagination-demo`

`GET /api/v1/auth/me` 需要认证，但不需要业务权限。
