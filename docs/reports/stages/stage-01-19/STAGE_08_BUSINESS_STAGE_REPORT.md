# 企业知识工作台后端开发阶段 8 报告：Business Stage Module

## 1. 本阶段目标

本阶段开发系统第二个基础业务字典模块：BusinessStage。

本阶段严格限制在 BusinessStage 范围内，未进入 KnowledgePackage，也未开发 MaterialType、FileAsset、FileVersion、User、Department、Role、Permission、Favorite、RecentUsage、Search、OperationLog、DownloadLog、百度 SSO、JWT、Redis、Elasticsearch、Swagger、对象存储、Docker、Kubernetes 等能力。

## 2. Model

新增 Prisma Model：`BusinessStage`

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
backend/prisma/migrations/20260715030000_add_business_stage/migration.sql
```

未修改旧 migration。

## 4. DTO

新增：

- `BusinessStageParamDto`
- `CreateBusinessStageDto`
- `DeleteBusinessStageQueryDto`
- `ListBusinessStagesQueryDto`
- `UpdateBusinessStageDto`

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
GET    /api/v1/business-stages
GET    /api/v1/business-stages/:id
POST   /api/v1/business-stages
PUT    /api/v1/business-stages/:id
DELETE /api/v1/business-stages/:id?version=<number>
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
backend/src/modules/business-stage/business-stage.repository.ts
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
backend/src/modules/business-stage/business-stage.service.ts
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

BusinessStage Service 复用 `BackendLoggerService`。

记录：

- 创建 BusinessStage
- 软删除 BusinessStage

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
backend/prisma/migrations/20260715030000_add_business_stage/migration.sql
backend/src/modules/business-stage/business-stage.controller.ts
backend/src/modules/business-stage/business-stage.module.ts
backend/src/modules/business-stage/business-stage.repository.ts
backend/src/modules/business-stage/business-stage.service.ts
backend/src/modules/business-stage/business-stage.service.spec.ts
backend/src/modules/business-stage/dto/business-stage-param.dto.ts
backend/src/modules/business-stage/dto/create-business-stage.dto.ts
backend/src/modules/business-stage/dto/delete-business-stage-query.dto.ts
backend/src/modules/business-stage/dto/list-business-stages-query.dto.ts
backend/src/modules/business-stage/dto/update-business-stage.dto.ts
backend/test/business-stage.e2e-spec.ts
docs/backend/BUSINESS_STAGE_MODULE_SPEC.md
docs/reports/stages/stage-01-19/STAGE_08_BUSINESS_STAGE_REPORT.md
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
通过。12 个测试套件、48 个测试全部通过。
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

- health e2e、business-scene e2e、product e2e、business-stage e2e 均受同一沙箱网络限制影响。
- BusinessStage e2e 文件已新增，覆盖创建、keyword 查询、详情、更新、版本冲突、软删除与 Validation。
- 当前 e2e 失败原因是运行环境限制，不是 BusinessStage 编译、类型、lint 或单元测试错误。

## 20. 是否修改其它模块

仅修改：

- `backend/src/app.module.ts`，用于注册 `BusinessStageModule`

未修改：

- BusinessScene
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
BusinessStage
```

未新增：

- MaterialType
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

下一阶段可在用户确认后继续开发另一个独立基础字典模块。

建议优先考虑：

- MaterialType 独立阶段

但不要在未确认前提前开发 KnowledgePackage 或任何关联关系。
