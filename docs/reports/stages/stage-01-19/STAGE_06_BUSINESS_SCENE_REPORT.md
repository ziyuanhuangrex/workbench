# 企业知识工作台后端开发阶段 6 报告：Business Scene Module

## 1. 本阶段目标

本阶段开发系统第一个正式业务模块：Business Scene。

本阶段严格限制在 Business Scene 范围内，未新增 User、Role、Permission、Product、KnowledgePackage、File、Search、Favorite、RecentUsage、OperationLog、DownloadLog 等其它业务模块。

## 2. 实现范围

本阶段完成：

- BusinessScene Prisma Model
- Prisma Migration SQL
- Business Scene DTO
- Business Scene Controller
- Business Scene Service
- Business Scene Repository
- CRUD API
- 分页查询
- 排序
- 软删除
- 乐观锁
- Validation
- 单元测试
- e2e 测试文件

## 3. Prisma Model

新增模型：`BusinessScene`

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
- 表名映射为 `business_scenes`

## 4. Migration

新增迁移目录：

```text
backend/prisma/migrations/20260715000000_add_business_scene/
```

新增迁移文件：

```text
backend/prisma/migrations/20260715000000_add_business_scene/migration.sql
```

本阶段未要求本机必须连接 PostgreSQL，因此未执行真实数据库迁移，只提交迁移 SQL 与 Prisma schema。

## 5. API

新增 API：

```text
GET    /api/v1/business-scenes
GET    /api/v1/business-scenes/:id
POST   /api/v1/business-scenes
PUT    /api/v1/business-scenes/:id
DELETE /api/v1/business-scenes/:id
```

说明：

- 所有 API 复用阶段 4 的统一 Response。
- 所有异常复用 Global Exception。
- 所有校验复用 ValidationPipe。
- RequestId、Logger、API Prefix 均复用既有基础设施。

## 6. 分页与排序

`GET /business-scenes` 支持：

- `page`
- `pageSize`
- `sortBy`
- `sortOrder`

允许排序字段：

- `code`
- `name`
- `sortOrder`
- `createdAt`
- `updatedAt`

默认：

- `sortBy=sortOrder`
- `sortOrder=asc`

## 7. 软删除

删除接口执行软删除：

- 写入 `deletedAt`
- `version + 1`
- 查询默认只返回 `deletedAt = null` 的记录

本阶段没有使用真实物理删除。

## 8. 乐观锁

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

## 9. Validation

新增 DTO：

- `BusinessSceneParamDto`
- `CreateBusinessSceneDto`
- `UpdateBusinessSceneDto`
- `ListBusinessScenesQueryDto`

校验包括：

- UUID
- code 长度与字符范围
- name 长度
- description 长度
- sortOrder 整数范围
- isEnabled 布尔值
- version 正整数
- sortBy 白名单
- sortOrder 白名单

## 10. Logger

Business Scene Service 复用 `BackendLoggerService`。

记录：

- 创建 Business Scene
- 软删除 Business Scene

未引入第三方 Logger。

## 11. 新增文件

```text
backend/prisma/migrations/20260715000000_add_business_scene/migration.sql
backend/src/modules/business-scene/business-scene.controller.ts
backend/src/modules/business-scene/business-scene.module.ts
backend/src/modules/business-scene/business-scene.repository.ts
backend/src/modules/business-scene/business-scene.service.ts
backend/src/modules/business-scene/business-scene.service.spec.ts
backend/src/modules/business-scene/dto/business-scene-param.dto.ts
backend/src/modules/business-scene/dto/create-business-scene.dto.ts
backend/src/modules/business-scene/dto/list-business-scenes-query.dto.ts
backend/src/modules/business-scene/dto/update-business-scene.dto.ts
backend/test/business-scene.e2e-spec.ts
docs/reports/stages/stage-01-19/STAGE_06_BUSINESS_SCENE_REPORT.md
```

## 12. 修改文件

```text
backend/prisma/schema.prisma
backend/src/app.module.ts
```

## 13. 新增依赖

无。

本阶段未新增 ORM、数据库驱动、JWT、Passport、Swagger、对象存储 SDK 或其它业务依赖。

## 14. 运行结果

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
通过。9 个测试套件、18 个测试全部通过。
```

### test:e2e

命令：

```bash
pnpm test:e2e
```

结果：

```text
当前 Codex 沙箱环境阻止 HTTP Server 监听 0.0.0.0，导致 supertest 在监听临时端口时触发 listen EPERM。
原有 health e2e 与新增 business-scene e2e 均受该环境限制影响。
```

说明：

- e2e 测试文件已新增。
- 本次失败点发生在沙箱网络监听限制，不是 Business Scene 编译、类型、lint 或单元测试错误。
- 在允许本地监听端口的普通开发环境中，需要重新执行 `pnpm test:e2e` 完成 HTTP 层验收。

## 15. 是否修改前端

否。

## 16. 是否新增其它业务模块

否。

本阶段只新增：

```text
BusinessScene
```

## 17. 是否新增数据库业务 Entity

是，仅新增：

```text
BusinessScene
```

未新增任何其它业务 Entity。

## 18. 是否修改阶段 1-5 基础设施

未修改阶段 1-5 的基础设施实现。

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

## 19. 下一阶段建议

下一阶段可在用户确认后进入阶段 7。

建议不要直接进入复杂业务域，优先选择与 Business Scene 有天然关系的轻量模块，例如：

- Product Taxonomy
- Workflow Stage
- Workflow Output

并继续沿用本阶段形成的 CRUD、软删除、乐观锁与测试结构。
