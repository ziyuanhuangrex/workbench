# Product Module Spec

## 1. 模块边界

Product Module 是产品基础模块，只负责 Product 自身的基础 CRUD 能力。

本模块不包含：

- ProductCategory 实体
- 产品分类树
- 父子产品
- Product 与 BusinessScene 的关联
- Product 与 KnowledgePackage 的关联
- Product 与文件的关联
- 产品权限
- 产品批量导入

## 2. 数据模型

Prisma Model：`Product`

字段：

- `id`
- `code`
- `name`
- `category`
- `description`
- `sortOrder`
- `isEnabled`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. category 规则

`category` 是轻量字符串字段。

规则：

- 必填
- 普通字符串
- 最大长度 64
- 不使用 Prisma enum
- 不创建 ProductCategory 实体
- 不写死 IaaS、PaaS、SaaS 等固定枚举
- 创建和更新时会去除首尾空格
- 去除首尾空格后不允许为空

索引：

```text
category + deletedAt
```

## 4. code 规则

`code` 全表唯一。

规则：

- 创建时必须唯一
- 软删除记录仍占用 code
- 不允许复用软删除 Product 的 code
- 不允许通过更新接口修改 code

## 5. API

```text
GET    /api/v1/products
GET    /api/v1/products/:id
POST   /api/v1/products
PUT    /api/v1/products/:id
DELETE /api/v1/products/:id?version=<number>
```

所有 API 复用：

- 统一成功响应
- 统一错误响应
- Global Exception Filter
- ValidationPipe
- RequestId
- Logger

## 6. 查询

`GET /api/v1/products` 支持：

- `page`
- `pageSize`
- `keyword`
- `category`
- `sortBy`
- `sortOrder`

## 7. keyword 搜索

keyword 搜索范围：

- `code`
- `name`
- `description`

说明：

- `category` 不参与 keyword 模糊搜索
- `category` 使用独立精确筛选

## 8. category 筛选

`category` 为精确筛选。

示例：

```text
GET /api/v1/products?category=基础云
```

## 9. 排序

允许排序字段：

- `code`
- `name`
- `category`
- `sortOrder`
- `createdAt`
- `updatedAt`

默认：

```text
sortBy=sortOrder
sortOrder=asc
```

## 10. 启用与停用

Product 使用 `isEnabled` 表示启用与停用状态。

本阶段不新增独立启用/停用 API，状态通过创建和更新接口维护。

## 11. 软删除

删除接口执行软删除：

- 写入 `deletedAt`
- `version + 1`

查询默认只返回：

```text
deletedAt = null
```

## 12. 乐观锁

更新接口必须提供 `version`。

删除接口通过 query string 提供 `version`：

```text
DELETE /api/v1/products/:id?version=1
```

写入失败后区分：

- Product 不存在或已删除：`NOT_FOUND`
- Product 存在但版本不匹配：`VERSION_CONFLICT`

## 13. Migration

Product 原始 migration：

```text
backend/prisma/migrations/20260715010000_add_product/migration.sql
```

category 修正 migration：

```text
backend/prisma/migrations/20260715020000_add_product_category/migration.sql
```

已提交 migration 保持不可变，后续修正通过新 migration 表达。
