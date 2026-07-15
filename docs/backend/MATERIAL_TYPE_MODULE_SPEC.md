# Material Type Module Spec

## 1. 模块边界

Material Type Module 是材料类型基础字典模块。

本模块只负责 MaterialType 自身的基础能力，不包含：

- KnowledgePackage
- FileAsset
- FileVersion
- User
- Department
- Role
- Permission
- Favorite
- RecentUsage
- Search
- OperationLog
- DownloadLog
- 百度 SSO
- JWT
- Redis
- Elasticsearch
- Swagger
- 对象存储

## 2. 数据模型

Prisma Model：`MaterialType`

字段：

- `id`
- `code`
- `name`
- `description`
- `sortOrder`
- `isEnabled`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. 约束

- `id` 使用 UUID 主键
- `code` 全局唯一
- `name` 必填
- `description` 可选
- `sortOrder` 默认 0
- `isEnabled` 默认 true
- `deletedAt` 用于软删除
- `version` 用于乐观锁

## 4. API

```text
GET    /api/v1/material-types
GET    /api/v1/material-types/:id
POST   /api/v1/material-types
PUT    /api/v1/material-types/:id
DELETE /api/v1/material-types/:id?version=<number>
```

所有 API 复用：

- 统一成功响应
- 统一错误响应
- Global Exception Filter
- ValidationPipe
- RequestId
- Logger

## 5. 查询

`GET /api/v1/material-types` 支持：

- `page`
- `pageSize`
- `keyword`
- `sortBy`
- `sortOrder`

## 6. keyword 搜索

keyword 搜索范围：

- `code`
- `name`

## 7. 排序

允许排序字段：

- `code`
- `name`
- `sortOrder`
- `createdAt`
- `updatedAt`

默认：

```text
sortBy=sortOrder
sortOrder=asc
```

## 8. 启用与停用

MaterialType 使用 `isEnabled` 表示启用与停用状态。

本阶段不新增独立启用/停用 API，状态通过创建和更新接口维护。

## 9. 软删除

删除接口执行软删除：

- 写入 `deletedAt`
- `version + 1`

查询默认只返回：

```text
deletedAt = null
```

## 10. 乐观锁

更新接口必须提供 `version`。

删除接口通过 query string 提供 `version`：

```text
DELETE /api/v1/material-types/:id?version=1
```

写入失败后区分：

- MaterialType 不存在或已删除：`NOT_FOUND`
- MaterialType 存在但版本不匹配：`VERSION_CONFLICT`

## 11. Migration

MaterialType migration：

```text
backend/prisma/migrations/20260715040000_add_material_type/migration.sql
```

已提交 migration 不回写，后续修正应通过新 migration 表达。
