# 企业知识工作台后端开发阶段 10 报告：Knowledge Package Module

## 1. 本阶段目标

本阶段开发系统第一个核心业务模块：KnowledgePackage。

本阶段严格限制在 KnowledgePackage 范围内，未开发 FileAsset、FileVersion、Search、Favorite、RecentUsage、User、Department、Role、Permission、JWT、百度 SSO、对象存储、Docker、Kubernetes 等能力。

## 2. Model

新增 Prisma Model：`KnowledgePackage`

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

约束：

- UUID 主键
- `code` 全局唯一
- `name` 必填
- `owner` 必填
- `status` 字符串，默认 `DRAFT`
- `sortOrder` 默认 0
- `isEnabled` 默认 true
- `deletedAt` 软删除
- `version` 乐观锁

索引：

- `deletedAt + sortOrder`
- `deletedAt + status`
- `deletedAt + isEnabled`
- `businessSceneId + deletedAt`
- `businessStageId + deletedAt`
- `productId + deletedAt`
- `materialTypeId + deletedAt`

## 3. Relation

KnowledgePackage belongs to：

- BusinessScene
- BusinessStage
- Product
- MaterialType

对应反向关联：

- `BusinessScene.packages[]`
- `BusinessStage.packages[]`
- `Product.packages[]`
- `MaterialType.packages[]`

本阶段未建立：

- 多对多
- PackageFile
- PackageMember
- Tag

## 4. Migration

新增独立 migration：

```text
backend/prisma/migrations/20260715050000_add_knowledge_package/migration.sql
```

未修改旧 migration。

## 5. DTO

新增：

- `KnowledgePackageParamDto`
- `CreateKnowledgePackageDto`
- `UpdateKnowledgePackageDto`
- `DeleteKnowledgePackageQueryDto`
- `ListKnowledgePackagesQueryDto`

Validation 覆盖：

- UUID
- code 长度与字符范围
- name 长度
- description 长度
- owner 长度
- status 白名单
- sortOrder 整数范围
- isEnabled 布尔值
- version 正整数
- keyword 长度
- sortBy 白名单
- sortOrder 白名单

## 6. API

新增 API：

```text
GET    /api/v1/knowledge-packages
GET    /api/v1/knowledge-packages/:id
POST   /api/v1/knowledge-packages
PUT    /api/v1/knowledge-packages/:id
DELETE /api/v1/knowledge-packages/:id?version=<number>
```

所有 API 复用：

- 统一 Response
- 统一 Exception
- Validation
- RequestId
- Logger
- API Prefix

## 7. Repository

新增：

```text
backend/src/modules/knowledge-package/knowledge-package.repository.ts
```

Repository 只负责 Prisma 访问：

- `count`
- `findMany`
- `findActiveById`
- `findByCode`
- `findActiveBusinessSceneById`
- `findActiveBusinessStageById`
- `findActiveProductById`
- `findActiveMaterialTypeById`
- `create`
- `updateWithVersion`
- `softDeleteWithVersion`

未在 Repository 中编写业务逻辑。

## 8. Service

新增：

```text
backend/src/modules/knowledge-package/knowledge-package.service.ts
```

Service 负责：

- CRUD
- keyword 查询条件构造
- code 唯一性检查
- 关联实体存在性校验
- 乐观锁冲突判断
- 软删除
- Logger

## 9. Logger

KnowledgePackage Service 复用 `BackendLoggerService`。

记录：

- 创建 KnowledgePackage
- 软删除 KnowledgePackage

未新增第三方 Logger。

## 10. Validation

所有入参复用全局 ValidationPipe。

非法请求通过统一错误响应返回：

```text
VALIDATION_ERROR
```

## 11. 关联校验

创建 KnowledgePackage 时必须验证：

- BusinessScene 存在且未软删除
- BusinessStage 存在且未软删除
- Product 存在且未软删除
- MaterialType 存在且未软删除

更新 KnowledgePackage 时，如果提供新的关联 ID，也会验证对应实体存在且未软删除。

关联不存在时返回：

```text
NOT_FOUND
```

## 12. 软删除

删除接口不做物理删除。

软删除行为：

- 写入 `deletedAt`
- `version + 1`

列表和详情默认只查询 `deletedAt = null`。

## 13. 乐观锁

更新接口要求 body 提供 `version`。

删除接口要求 query 提供 `version`。

写入失败后：

- 记录不存在或已删除：`NOT_FOUND`
- 记录存在但 version 不匹配：`VERSION_CONFLICT`

## 14. 新增文件

```text
backend/prisma/migrations/20260715050000_add_knowledge_package/migration.sql
backend/src/modules/knowledge-package/dto/create-knowledge-package.dto.ts
backend/src/modules/knowledge-package/dto/delete-knowledge-package-query.dto.ts
backend/src/modules/knowledge-package/dto/knowledge-package-param.dto.ts
backend/src/modules/knowledge-package/dto/list-knowledge-packages-query.dto.ts
backend/src/modules/knowledge-package/dto/update-knowledge-package.dto.ts
backend/src/modules/knowledge-package/knowledge-package.controller.ts
backend/src/modules/knowledge-package/knowledge-package.module.ts
backend/src/modules/knowledge-package/knowledge-package.repository.ts
backend/src/modules/knowledge-package/knowledge-package.service.ts
backend/src/modules/knowledge-package/knowledge-package.service.spec.ts
backend/test/knowledge-package.e2e-spec.ts
docs/backend/KNOWLEDGE_PACKAGE_MODULE_SPEC.md
docs/reports/stages/stage-01-19/STAGE_10_KNOWLEDGE_PACKAGE_REPORT.md
```

## 15. 修改文件

```text
backend/prisma/schema.prisma
backend/src/app.module.ts
```

## 16. 新增依赖

无。

未新增 JWT、Swagger、Redis、Elasticsearch、对象存储 SDK 或其它业务依赖。

## 17. build

命令：

```bash
pnpm build
```

结果：

```text
通过。
```

## 18. typecheck

命令：

```bash
pnpm typecheck
```

结果：

```text
通过。
```

## 19. lint

命令：

```bash
pnpm lint
```

结果：

```text
通过。
```

## 20. test

命令：

```bash
pnpm test
```

结果：

```text
通过。14 个测试套件、68 个测试全部通过。
```

覆盖：

- 分页查询
- keyword 搜索
- 维度筛选
- 状态筛选
- 创建
- 唯一性校验
- 关联存在性校验
- 更新
- 乐观锁版本冲突
- 删除
- 软删除
- NOT_FOUND

## 21. e2e

命令：

```bash
pnpm test:e2e
```

结果：

```text
当前 Codex 沙箱环境阻止 HTTP Server 监听 0.0.0.0，导致 supertest 在监听临时端口时触发 listen EPERM。
```

说明：

- 现有所有 e2e 均受同一沙箱网络限制影响。
- KnowledgePackage e2e 文件已新增，覆盖创建、筛选、详情、更新、版本冲突、软删除、关联不存在与 Validation。
- 当前 e2e 失败原因是运行环境限制，不是 KnowledgePackage 编译、类型、lint 或单元测试错误。

## 22. 是否修改其它模块

仅修改：

- `backend/src/app.module.ts`，用于注册 `KnowledgePackageModule`
- `backend/prisma/schema.prisma`，用于新增 KnowledgePackage 及四个基础字典模型的 `packages[]` 反向关联

未修改：

- BusinessScene 业务代码
- BusinessStage 业务代码
- Product 业务代码
- MaterialType 业务代码
- DatabaseModule
- Logger
- Validation
- Response
- Exception
- RequestId
- 前端代码

## 23. 下一阶段建议

下一阶段可在用户确认后进入 FileAsset / FileVersion 的独立设计与开发阶段。

不要在未确认前提前开发搜索、对象存储、SSO 或权限系统。
