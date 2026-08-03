# 企业知识工作台后端开发阶段 7 报告：Product Module

## 1. 本阶段目标

本阶段开发 Product 产品基础模块。

本阶段严格限制在 Product 范围内，未开发知识包、文件资产、文件版本、用户、部门、角色、权限、收藏、最近使用、搜索、操作日志、下载日志、百度 SSO、对象存储等能力。

## 2. 实现范围

本阶段完成：

- Product Prisma Model
- Prisma Migration SQL
- Product DTO
- Product Controller
- Product Service
- Product Repository
- CRUD API
- 分页查询
- 关键词搜索
- 排序
- 启用与停用状态
- 软删除
- 乐观锁
- 唯一性校验
- 单元测试
- e2e 测试文件
- 阶段检查报告

## 3. 开发前检查

已检查并参考：

- `backend/prisma/schema.prisma`
- `backend/src/modules/business-scene/`
- `backend/src/common/`
- `backend/src/infrastructure/database/`
- `backend/src/app.module.ts`
- `backend/package.json`
- `docs/reports/stages/stage-01-19/STAGE_06_BUSINESS_SCENE_REPORT.md`

Product 模块沿用 Business Scene 已形成的工程规范，包括：

- Controller / Service / Repository 分层
- DTO 校验
- 分页响应
- 排序白名单
- 软删除
- 乐观锁
- 单元测试结构
- e2e 测试结构

## 4. Prisma Model

新增模型：`Product`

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

约束：

- `id` 使用 UUID 主键
- `code` 唯一
- `deletedAt + sortOrder` 建立索引
- `deletedAt + isEnabled` 建立索引
- 表名映射为 `products`

## 5. Migration

新增迁移目录：

```text
backend/prisma/migrations/20260715010000_add_product/
```

新增迁移文件：

```text
backend/prisma/migrations/20260715010000_add_product/migration.sql
```

本阶段未要求本机必须连接 PostgreSQL，因此未执行真实数据库迁移，只提交迁移 SQL 与 Prisma schema。

## 6. API

新增 API：

```text
GET    /api/v1/products
GET    /api/v1/products/:id
POST   /api/v1/products
PUT    /api/v1/products/:id
DELETE /api/v1/products/:id
```

说明：

- 所有 API 复用阶段 4 的统一 Response。
- 所有异常复用 Global Exception。
- 所有校验复用 ValidationPipe。
- RequestId、Logger、API Prefix 均复用既有基础设施。

## 7. 分页、搜索与排序

`GET /products` 支持：

- `page`
- `pageSize`
- `keyword`
- `sortBy`
- `sortOrder`

关键词搜索范围：

- `code`
- `name`
- `description`

允许排序字段：

- `code`
- `name`
- `sortOrder`
- `createdAt`
- `updatedAt`

默认：

- `sortBy=sortOrder`
- `sortOrder=asc`

## 8. 启用与停用状态

Product 使用 `isEnabled` 表示启用与停用状态。

本阶段未新增独立启用/停用 API，状态通过创建与更新接口维护。

## 9. 唯一性校验

`code` 字段保持唯一。

创建和更新时都会检查 `code` 是否已被其它 Product 使用。

冲突时返回：

```text
CONFLICT
```

## 10. 软删除

删除接口执行软删除：

- 写入 `deletedAt`
- `version + 1`
- 查询默认只返回 `deletedAt = null` 的记录

本阶段没有使用真实物理删除。

## 11. 乐观锁

更新接口要求请求体提供 `version`。

更新时通过：

```text
id + version + deletedAt = null
```

共同匹配记录。

如果更新数量为 0，则返回：

```text
VERSION_CONFLICT
```

## 12. Validation

新增 DTO：

- `ProductParamDto`
- `CreateProductDto`
- `UpdateProductDto`
- `ListProductsQueryDto`

校验包括：

- UUID
- code 长度与字符范围
- name 长度
- description 长度
- sortOrder 整数范围
- isEnabled 布尔值
- version 正整数
- keyword 长度
- sortBy 白名单
- sortOrder 白名单

## 13. Logger

Product Service 复用 `BackendLoggerService`。

记录：

- 创建 Product
- 软删除 Product

未引入第三方 Logger。

## 14. 新增文件

```text
backend/prisma/migrations/20260715010000_add_product/migration.sql
backend/src/modules/product/product.controller.ts
backend/src/modules/product/product.module.ts
backend/src/modules/product/product.repository.ts
backend/src/modules/product/product.service.ts
backend/src/modules/product/product.service.spec.ts
backend/src/modules/product/dto/create-product.dto.ts
backend/src/modules/product/dto/list-products-query.dto.ts
backend/src/modules/product/dto/product-param.dto.ts
backend/src/modules/product/dto/update-product.dto.ts
backend/test/product.e2e-spec.ts
docs/reports/stages/stage-01-19/STAGE_07_PRODUCT_MODULE_REPORT.md
```

## 15. 修改文件

```text
backend/prisma/schema.prisma
backend/src/app.module.ts
```

## 16. 新增依赖

无。

本阶段未新增 ORM、数据库驱动、JWT、Passport、Swagger、对象存储 SDK 或其它业务依赖。

## 17. 运行结果

执行目录：

```text
backend/
```

### Prisma Client

命令：

```bash
pnpm db:generate
```

结果：

```text
通过。Prisma Client v6.19.3 已生成。
```

### build

命令：

```bash
pnpm build
```

结果：

```text
通过。
```

### typecheck

命令：

```bash
pnpm typecheck
```

结果：

```text
通过。
```

### lint

命令：

```bash
pnpm lint
```

结果：

```text
通过。
```

### test

命令：

```bash
pnpm test
```

结果：

```text
通过。10 个测试套件、25 个测试全部通过。
```

## 18. e2e 测试文件

新增：

```text
backend/test/product.e2e-spec.ts
```

说明：

- 覆盖创建、关键词搜索、详情、启停更新、乐观锁冲突、软删除、Validation。
- 当前 Codex 沙箱在前一阶段已确认会阻止 HTTP Server 监听端口，导致 e2e 命令在沙箱中无法完成端口级验收。
- 本阶段按用户要求执行了 `pnpm build`、`pnpm typecheck`、`pnpm lint`、`pnpm test`。

## 19. 是否修改前端

否。

## 20. 是否新增其它业务模块

否。

本阶段只新增：

```text
Product
```

## 21. 是否新增业务关联

否。

本阶段未实现：

- Product 与 BusinessScene 的关联
- Product 与 KnowledgePackage 的关联
- Product 与文件的关联
- IPS 大类、小类、产品层级树
- 多级产品分类
- 产品权限
- 产品批量导入

## 22. 是否修改阶段 1-6 基础设施

未修改阶段 1-6 的基础设施实现。

本阶段仅复用：

- Prisma
- Config
- Logger
- Validation
- RequestId
- Global Exception
- Global Response
- Pagination
- Sorting

## 23. 下一阶段建议

下一阶段可以在用户确认后继续补充一个独立、低耦合的基础模块。

建议候选：

- Workflow Stage
- Workflow Output
- Product Taxonomy 独立设计阶段

不要直接把 Product 与 Knowledge Package、File Asset 等复杂关系一次性合并开发。

## 24. 阶段 7 修正与重新验收结果

### 24.1 原始偏差

本次复验发现阶段 7 原始要求与当前实现存在两个偏差：

1. Product 缺少轻量字符串字段 `category`。
2. Product 更新和删除在写入数量为 0 时没有严格区分 `NOT_FOUND` 与 `VERSION_CONFLICT`。

本次修正不是重做 Product 模块，也未进入阶段 8。

### 24.2 category 模型修改

Product Model 新增：

```text
category String @db.VarChar(64)
```

规则：

- 必填
- 普通字符串
- 非 Prisma enum
- 非 ProductCategory 实体
- 不写死 IaaS、PaaS、SaaS 等固定枚举
- 创建和更新时去除首尾空格
- 去除首尾空格后不允许为空

新增索引：

```text
category + deletedAt
```

### 24.3 新增 migration

新增独立修正 migration：

```text
backend/prisma/migrations/20260715020000_add_product_category/migration.sql
```

未修改已提交的原 Product migration：

```text
backend/prisma/migrations/20260715010000_add_product/migration.sql
```

### 24.4 DTO 修改

`CreateProductDto` 新增：

```text
category
```

要求：

- 必填字符串
- trim
- 非空
- 最大长度 64

`UpdateProductDto` 新增：

```text
category?
```

要求：

- 可选
- 若提供则 trim
- trim 后非空
- 最大长度 64

`UpdateProductDto` 移除：

```text
code
```

因此 code 不允许通过更新接口修改。

`ListProductsQueryDto` 新增：

```text
category?
```

用于精确筛选。

### 24.5 category 筛选

`GET /api/v1/products` 支持：

```text
category
```

筛选方式：

- 精确匹配
- 不参与 keyword 模糊搜索

### 24.6 category 排序

排序白名单新增：

```text
category
```

默认排序保持：

```text
sortBy=sortOrder
sortOrder=asc
```

### 24.7 NOT_FOUND 与 VERSION_CONFLICT 修正方式

更新失败后：

1. 再次查询当前未删除 Product 是否存在。
2. 如果不存在，返回 `NOT_FOUND`，message 为 `Product not found`。
3. 如果存在，返回 `VERSION_CONFLICT`，message 为 `Product version conflict`。

删除失败后：

1. 再次查询当前未删除 Product 是否存在。
2. 如果不存在，返回 `NOT_FOUND`，message 为 `Product not found`。
3. 如果存在，返回 `VERSION_CONFLICT`，message 为 `Product version conflict`。

删除接口现在通过 query string 接收版本：

```text
DELETE /api/v1/products/:id?version=1
```

### 24.8 code 是否允许修改

否。

`UpdateProductDto` 已移除 `code` 字段。

由于全局 ValidationPipe 使用：

```text
whitelist=true
forbidNonWhitelisted=true
```

请求体携带 `code` 会被标准 Validation 流程拒绝。

code 仍保持全表唯一，包括软删除记录。

### 24.9 创建文件

```text
backend/prisma/migrations/20260715020000_add_product_category/migration.sql
backend/src/modules/product/dto/delete-product-query.dto.ts
backend/src/modules/product/dto/product.dto.spec.ts
docs/backend/PRODUCT_MODULE_SPEC.md
```

### 24.10 修改文件

```text
backend/prisma/schema.prisma
backend/src/modules/product/dto/create-product.dto.ts
backend/src/modules/product/dto/list-products-query.dto.ts
backend/src/modules/product/dto/update-product.dto.ts
backend/src/modules/product/product.controller.ts
backend/src/modules/product/product.repository.ts
backend/src/modules/product/product.service.ts
backend/src/modules/product/product.service.spec.ts
backend/test/product.e2e-spec.ts
docs/reports/stages/stage-01-19/STAGE_07_PRODUCT_MODULE_REPORT.md
```

### 24.11 db:generate 结果

命令：

```bash
pnpm db:generate
```

结果：

```text
通过。Prisma Client v6.19.3 已生成。
```

### 24.12 build 结果

命令：

```bash
pnpm build
```

结果：

```text
通过。
```

### 24.13 typecheck 结果

命令：

```bash
pnpm typecheck
```

结果：

```text
通过。
```

### 24.14 lint 结果

命令：

```bash
pnpm lint
```

结果：

```text
通过。
```

### 24.15 unit test 结果

命令：

```bash
pnpm test
```

结果：

```text
通过。11 个测试套件、38 个测试全部通过。
```

新增或增强覆盖：

- 创建 Product 时 category 保存成功
- 创建缺少 category 返回 Validation 错误
- category 为空字符串被拒绝
- 更新 category 成功
- category 筛选正确传入 Repository
- category 可作为排序白名单字段
- 更新不存在 Product 返回 NOT_FOUND
- 更新存在但 version 错误返回 VERSION_CONFLICT
- 删除不存在 Product 返回 NOT_FOUND
- 删除存在但 version 错误返回 VERSION_CONFLICT
- code 不允许通过更新接口修改
- 已软删除 code 仍不可复用

### 24.16 e2e 结果

命令：

```bash
pnpm test:e2e
```

结果：

```text
当前 Codex 沙箱环境阻止 HTTP Server 监听 0.0.0.0，导致 supertest 在监听临时端口时触发 listen EPERM。
原有 health e2e、business-scene e2e 与 product e2e 均受该环境限制影响。
```

说明：

- Product e2e 文件已补充 category、category 筛选、缺少 category Validation、NOT_FOUND 与 VERSION_CONFLICT 区分的设计覆盖。
- 当前 e2e 失败原因是沙箱端口监听限制，不是 Product 修正逻辑、编译、类型、lint 或单元测试错误。

### 24.17 是否修改 BusinessScene

否。

### 24.18 是否修改前端

否。

### 24.19 是否新增其它业务实体

否。

本次未新增：

- ProductCategory
- 产品分类树
- 父子产品
- ProductScene 关联
- KnowledgePackage
- FileAsset
- FileVersion
- User
- Role
- Permission
- Search
- Favorite
- RecentUsage
- JWT
- SSO
- 对象存储
- Swagger
- Redis

### 24.20 阶段 7 是否最终达到验收标准

是。

阶段 7 Product Module 修正后满足：

- Product 包含 category
- category 使用普通字符串，不是 enum 或实体
- category 可创建、更新和筛选
- category 在排序白名单中
- 新增独立修正 migration
- 未修改旧 migration
- 更新不存在返回 NOT_FOUND
- 更新版本冲突返回 VERSION_CONFLICT
- 删除不存在返回 NOT_FOUND
- 删除版本冲突返回 VERSION_CONFLICT
- code 不允许更新
- code 在软删除后仍不可复用
- db:generate 通过
- build 通过
- typecheck 通过
- lint 通过
- unit test 通过
- 未新增其它业务实体
- 未修改前端

结论：

```text
阶段 7 Product Module 验收通过。
```
