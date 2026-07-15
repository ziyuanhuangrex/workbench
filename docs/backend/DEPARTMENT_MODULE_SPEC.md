# Department Module Spec

## 1. 业务含义

Department 表示企业组织架构中的部门节点，用于为后续用户、权限、内容归属和组织架构同步提供基础字典。本阶段只实现部门本身，不实现用户、角色、权限、成员关系或外部通讯录同步。

## 2. code 唯一性

- `code` 是部门全局唯一编码。
- 只允许字母、数字、下划线和连字符。
- 创建后默认不可修改。
- 即使部门已软删除，`code` 也不得复用。

## 3. parentId 自关联

- `parentId = null` 表示根部门。
- `parentId` 指向同一张 `departments` 表中的父部门。
- 外键采用 Restrict，不使用 Cascade 物理删除。
- 本阶段不创建 User 或部门成员关系。

## 4. path 格式

- `path` 由后端生成，客户端不得传入。
- 根部门格式：`/{departmentId}`。
- 子部门格式：`/{rootId}/{childId}/{currentId}`。
- `path` 用于快速判断祖先与后代关系，并支持树查询。

## 5. level 规则

- 根部门 `level = 1`。
- 子部门 `level = parent.level + 1`。
- `level` 由后端计算，客户端不得传入。

## 6. 最大层级

- 最大层级固定为 `DEPARTMENT_MAX_DEPTH = 10`。
- 创建和移动都必须检查最大层级。
- 移动时会同时检查所有有效后代移动后的最大层级。

## 7. 创建部门流程

1. trim `code` 和 `name`。
2. 校验 `code` 未被占用。
3. 如果 `parentId` 为空，创建根部门。
4. 如果 `parentId` 存在，校验父部门存在且未软删除。
5. 使用 `crypto.randomUUID()` 先生成部门 id。
6. 根据父部门计算 `path` 和 `level`。
7. 在事务中创建部门。

## 8. 移动部门事务

移动部门使用 `DatabaseService.runInTransaction`。事务内完成：

- 查询当前部门；
- 校验 version；
- 查询新父部门；
- 循环校验；
- 查询全部未软删除后代；
- 计算新 path 和 level；
- 校验最大深度；
- 更新当前部门；
- 更新全部有效后代。

## 9. 循环校验

以下场景返回 `BAD_REQUEST`：

- 部门移动到自己；
- 部门移动到自己的直接子部门；
- 部门移动到任意后代；
- 移动后任意节点超过最大层级。

## 10. 后代 path 和 level 更新

移动部门后，Service 根据旧 path 与新 path 的差异，批量计算每个未软删除后代的新 `path` 和 `level`。已软删除后代不参与移动。

## 11. 删除子部门保护

本阶段只有不存在未软删除子部门时，才允许软删除部门。存在有效子部门时返回 `CONFLICT`，错误信息为 `Department has active child departments`。

## 12. 软删除

- 删除只设置 `deletedAt`。
- 不物理删除部门。
- 不级联删除子部门。
- 不级联影响未来用户或成员关系。

## 13. 乐观锁

- 更新、移动和删除均使用 `id + version + deletedAt=null`。
- 成功后 `version + 1`。
- 版本不一致返回 `VERSION_CONFLICT`。

## 14. 部门树查询

`GET /api/v1/departments/tree` 支持：

- `rootId`
- `isEnabled`
- `maxDepth`

树查询只获取一次候选数据，在内存中按 `parentId` 组装树，避免 N+1 查询。同级排序为 `sortOrder asc`，再按 `name asc`。

## 15. Repository / Service / Controller 职责

- Repository：只负责 Prisma 数据访问，不抛 HTTP 异常，不包装响应。
- Service：负责业务规则、循环校验、软删除、乐观锁、事务和 Logger。
- Controller：只负责路由、DTO 和调用 Service。

## 16. 当前未实现内容

- 未实现 User 关系。
- 未实现 Role 或 Permission。
- 未实现认证、JWT、Session 或百度 SSO。
- 未实现组织架构同步、LDAP 或通讯录同步。
- 未修改前端代码。
