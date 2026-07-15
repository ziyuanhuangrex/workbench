# Knowledge Package Module Spec

## 1. 模块边界

Knowledge Package Module 是企业知识工作台的核心知识包模块。

本模块只负责 KnowledgePackage 自身以及它与基础字典实体的一对多归属关系，不包含：

- FileAsset
- FileVersion
- PackageFile
- PackageMember
- Tag
- Search
- Favorite
- RecentUsage
- User
- Department
- Role
- Permission
- JWT
- 百度 SSO
- 对象存储

## 2. 数据模型

Prisma Model：`KnowledgePackage`

字段：

- `id`
- `code`
- `name`
- `description`
- `owner`
- `status`
- `sortOrder`
- `isEnabled`
- `businessSceneId`
- `businessStageId`
- `productId`
- `materialTypeId`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. 关系

KnowledgePackage belongs to：

- `BusinessScene`
- `BusinessStage`
- `Product`
- `MaterialType`

反向关系：

- `BusinessScene.packages[]`
- `BusinessStage.packages[]`
- `Product.packages[]`
- `MaterialType.packages[]`

本阶段不建立多对多关系。

## 4. 状态

`status` 使用普通字符串字段。

当前 DTO 允许：

- `DRAFT`
- `ACTIVE`
- `ARCHIVED`

本阶段不创建 Status Entity。

## 5. API

```text
GET    /api/v1/knowledge-packages
GET    /api/v1/knowledge-packages/:id
POST   /api/v1/knowledge-packages
PUT    /api/v1/knowledge-packages/:id
DELETE /api/v1/knowledge-packages/:id?version=<number>
```

所有 API 复用：

- 统一成功响应
- 统一错误响应
- Global Exception Filter
- ValidationPipe
- RequestId
- Logger

## 6. 查询

`GET /api/v1/knowledge-packages` 支持：

- `page`
- `pageSize`
- `keyword`
- `businessSceneId`
- `businessStageId`
- `productId`
- `materialTypeId`
- `status`
- `isEnabled`
- `sortBy`
- `sortOrder`

## 7. keyword 搜索

keyword 搜索范围：

- `code`
- `name`
- `description`

本阶段不做全文搜索，不接入 Elasticsearch。

## 8. 排序

允许排序字段：

- `code`
- `name`
- `status`
- `sortOrder`
- `createdAt`
- `updatedAt`

默认：

```text
sortBy=sortOrder
sortOrder=asc
```

## 9. 关联校验

创建和更新 KnowledgePackage 时，如果提供以下字段，需要校验对应实体存在且未软删除：

- `businessSceneId`
- `businessStageId`
- `productId`
- `materialTypeId`

关联不存在时返回：

```text
NOT_FOUND
```

## 10. 软删除

删除接口执行软删除：

- 写入 `deletedAt`
- `version + 1`

查询默认只返回：

```text
deletedAt = null
```

## 11. 乐观锁

更新接口必须提供 `version`。

删除接口通过 query string 提供 `version`：

```text
DELETE /api/v1/knowledge-packages/:id?version=1
```

写入失败后区分：

- KnowledgePackage 不存在或已删除：`NOT_FOUND`
- KnowledgePackage 存在但版本不匹配：`VERSION_CONFLICT`

## 12. Migration

KnowledgePackage migration：

```text
backend/prisma/migrations/20260715050000_add_knowledge_package/migration.sql
```

已提交 migration 不回写，后续修正应通过新 migration 表达。
