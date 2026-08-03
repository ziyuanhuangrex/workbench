# 企业知识工作台后端开发阶段 9 报告：Material Type Module

## 1. 本阶段目标

本阶段开发系统第三个基础业务字典模块：MaterialType。

本阶段严格限制在 MaterialType 范围内，未进入 KnowledgePackage，也未开发 FileAsset、FileVersion、User、Department、Role、Permission、Favorite、RecentUsage、Search、OperationLog、DownloadLog、百度 SSO、JWT、Redis、Elasticsearch、Swagger、对象存储、Docker、Kubernetes 等能力。

## 2. Model

新增 Prisma Model：`MaterialType`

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

- UUID 主键
- `code` 全局唯一
- `name` 必填
- `description` 可选
- `sortOrder` 默认 0
- `isEnabled` 默认 true
- `deletedAt` 软删除
- `version` 乐观锁

索引：

- `deletedAt + sortOrder`
- `deletedAt + isEnabled`

## 3. Migration

新增独立 migration：

```text
backend/prisma/migrations/20260715040000_add_material_type/migration.sql
```

未修改旧 migration。

## 4. DTO

新增：

- `MaterialTypeParamDto`
- `CreateMaterialTypeDto`
- `DeleteMaterialTypeQueryDto`
- `ListMaterialTypesQueryDto`
- `UpdateMaterialTypeDto`

Validation 覆盖：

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

## 5. API

新增 API：

```text
GET    /api/v1/material-types
GET    /api/v1/material-types/:id
POST   /api/v1/material-types
PUT    /api/v1/material-types/:id
DELETE /api/v1/material-types/:id?version=<number>
```

所有 API 复用：

- 统一 Response
- 统一 Exception
- Validation
- RequestId
- Logger
- API Prefix

## 6. Repository

新增：

```text
backend/src/modules/material-type/material-type.repository.ts
```

Repository 只负责 Prisma 访问：

- `count`
- `findMany`
- `findActiveById`
- `findByCode`
- `create`
- `updateWithVersion`
- `softDeleteWithVersion`

未在 Repository 中编写业务逻辑。

## 7. Service

新增：

```text
backend/src/modules/material-type/material-type.service.ts
```

Service 负责：

- 创建
- 更新
- 查询
- keyword 查询条件构造
- code 唯一性检查
- 乐观锁冲突判断
- 软删除
- Logger

## 8. Logger

MaterialType Service 复用 `BackendLoggerService`。

记录：

- 创建 MaterialType
- 软删除 MaterialType

未新增第三方 Logger。

## 9. Validation

所有入参复用全局 ValidationPipe。

非法请求通过统一错误响应返回：

```text
VALIDATION_ERROR
```

## 10. 乐观锁

更新接口要求 body 提供 `version`。

删除接口要求 query 提供 `version`。

写入失败后：

- 记录不存在或已删除：`NOT_FOUND`
- 记录存在但 version 不匹配：`VERSION_CONFLICT`

## 11. 软删除

删除接口不做物理删除。

软删除行为：

- 写入 `deletedAt`
- `version + 1`

列表和详情默认只查询 `deletedAt = null`。

## 12. 新增文件

```text
backend/prisma/migrations/20260715040000_add_material_type/migration.sql
backend/src/modules/material-type/material-type.controller.ts
backend/src/modules/material-type/material-type.module.ts
backend/src/modules/material-type/material-type.repository.ts
backend/src/modules/material-type/material-type.service.ts
backend/src/modules/material-type/material-type.service.spec.ts
backend/src/modules/material-type/dto/create-material-type.dto.ts
backend/src/modules/material-type/dto/delete-material-type-query.dto.ts
backend/src/modules/material-type/dto/list-material-types-query.dto.ts
backend/src/modules/material-type/dto/material-type-param.dto.ts
backend/src/modules/material-type/dto/update-material-type.dto.ts
backend/test/material-type.e2e-spec.ts
docs/backend/MATERIAL_TYPE_MODULE_SPEC.md
docs/reports/stages/stage-01-19/STAGE_09_MATERIAL_TYPE_REPORT.md
```

## 13. 修改文件

```text
backend/prisma/schema.prisma
backend/src/app.module.ts
```

## 14. 新增依赖

无。

未新增 JWT、Swagger、Redis、Elasticsearch、对象存储 SDK 或其它业务依赖。

## 15. build

命令：

```bash
pnpm build
```

结果：

```text
通过。
```

## 16. typecheck

命令：

```bash
pnpm typecheck
```

结果：

```text
通过。
```

## 17. lint

命令：

```bash
pnpm lint
```

结果：

```text
通过。
```

## 18. test

命令：

```bash
pnpm test
```

结果：

```text
通过。13 个测试套件、58 个测试全部通过。
```

覆盖：

- 分页查询
- keyword 搜索
- 创建
- 唯一性校验
- 更新
- 乐观锁版本冲突
- 删除
- 软删除
- NOT_FOUND

## 19. e2e

命令：

```bash
pnpm test:e2e
```

结果：

```text
当前 Codex 沙箱环境阻止 HTTP Server 监听 0.0.0.0，导致 supertest 在监听临时端口时触发 listen EPERM。
```

说明：

- health e2e、business-scene e2e、product e2e、business-stage e2e、material-type e2e 均受同一沙箱网络限制影响。
- MaterialType e2e 文件已新增，覆盖创建、keyword 查询、详情、更新、版本冲突、软删除与 Validation。
- 当前 e2e 失败原因是运行环境限制，不是 MaterialType 编译、类型、lint 或单元测试错误。

## 20. 是否修改其它模块

仅修改：

- `backend/src/app.module.ts`，用于注册 `MaterialTypeModule`

未修改：

- BusinessScene
- BusinessStage
- Product
- DatabaseModule
- Logger
- Validation
- Response
- Exception
- RequestId
- 前端代码

## 21. 是否新增其它业务实体

否。

本阶段只新增：

```text
MaterialType
```

未新增：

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

## 22. 下一阶段建议

下一阶段可在用户确认后进入 KnowledgePackage 的前置设计或继续补充其它独立字典模块。

不要在未确认前提前开发 KnowledgePackage、FileAsset、FileVersion 或任何关联关系。
