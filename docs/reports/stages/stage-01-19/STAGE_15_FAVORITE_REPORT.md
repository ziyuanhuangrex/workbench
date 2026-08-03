# Stage 15 Favorite Module Report

## Stage Goal

Stage 15 implements `Favorite`, the knowledge package favorite module.

This stage only allows a temporary `userKey` to favorite `KnowledgePackage`.

This stage does not implement real User, JWT, Session, Baidu SSO, Department, Role, Permission, RecentUsage, SearchHistory, Recommendation, file upload, file download, file preview, object storage, OperationLog, DownloadLog, Redis, Elasticsearch, Swagger, Docker, Nginx, or Kubernetes.

## Model

Added Prisma model:

- `Favorite`

Fields:

- `id`
- `userKey`
- `knowledgePackageId`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## Relation

Added:

- `KnowledgePackage.favorites`
- `Favorite.knowledgePackage`

No User relation was added.

No polymorphic resource favorite was added.

## Temporary Identity

`userKey` is used as a development-stage temporary identity input.

The module does not store passwords, tokens, cookies, SSO tickets, or session data.

Future authentication stages should provide `userKey` from request identity context instead of client-controlled input.

## Migration

Added independent migration:

- `backend/prisma/migrations/20260715090000_add_favorite/migration.sql`

No old migration was modified.

## Unique Constraint

Used PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "favorites_active_user_package_unique_idx"
ON "favorites"("userKey", "knowledgePackageId")
WHERE "deletedAt" IS NULL;
```

This prevents duplicate active favorites for the same userKey and KnowledgePackage.

## DTO

Added:

- `CreateFavoriteDto`
- `ListFavoritesQueryDto`
- `FavoriteParamDto`
- `FavoriteStatusQueryDto`
- `DeleteFavoriteQueryDto`

## API

Added:

- `GET /api/v1/favorites`
- `GET /api/v1/favorites/status`
- `GET /api/v1/favorites/:id`
- `POST /api/v1/favorites`
- `DELETE /api/v1/favorites/:id?version=<number>`

## Repository

Added:

- `FavoriteRepository`

Repository only handles Prisma access.

It does not contain HTTP exceptions, authentication, response wrapping, or business rules.

## Service

Added:

- `FavoriteService`

Service handles:

- Add favorite.
- Validate active KnowledgePackage before favoriting.
- Prevent duplicate active favorite.
- List favorites.
- Query favorite status.
- Soft delete favorite relation.
- Optimistic lock handling for canceling favorite.
- Logger calls.

## Logger

Reused `BackendLoggerService`.

Logs include favorite id and knowledge package id, not raw secrets or credentials.

## Validation

Reused global `ValidationPipe`.

Validation includes:

- `userKey` trim and length validation.
- UUID validation.
- Pagination validation.
- Sort whitelist.
- Version validation for delete.

## Soft Delete

Canceling a favorite sets `deletedAt` and increments `version`.

The related KnowledgePackage is not modified.

Normal favorite queries exclude soft-deleted Favorite records and soft-deleted KnowledgePackage records.

## Optimistic Lock

Canceling a favorite requires `version`.

Failures distinguish:

- `NOT_FOUND`
- `VERSION_CONFLICT`

## Created Files

- `backend/prisma/migrations/20260715090000_add_favorite/migration.sql`
- `backend/src/modules/favorite/dto/create-favorite.dto.ts`
- `backend/src/modules/favorite/dto/list-favorites-query.dto.ts`
- `backend/src/modules/favorite/dto/favorite-param.dto.ts`
- `backend/src/modules/favorite/dto/favorite-status-query.dto.ts`
- `backend/src/modules/favorite/dto/delete-favorite-query.dto.ts`
- `backend/src/modules/favorite/favorite.repository.ts`
- `backend/src/modules/favorite/favorite.service.ts`
- `backend/src/modules/favorite/favorite.controller.ts`
- `backend/src/modules/favorite/favorite.module.ts`
- `backend/src/modules/favorite/favorite.service.spec.ts`
- `backend/test/favorite.e2e-spec.ts`
- `docs/backend/FAVORITE_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_15_FAVORITE_REPORT.md`

## Modified Files

- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`

## New Dependencies

None.

## db:generate Result

Passed.

```text
pnpm db:generate
Generated Prisma Client (v6.19.3)
```

## build Result

Passed.

```text
pnpm build
$ nest build
```

## typecheck Result

Passed.

```text
pnpm typecheck
$ tsc --noEmit -p tsconfig.json
```

## lint Result

Passed after removing two unused variables introduced during Stage 15 development.

```text
pnpm lint
$ eslint "src/**/*.ts" "test/**/*.ts"
```

## Unit Test Result

Passed.

```text
pnpm test
Test Suites: 19 passed, 19 total
Tests:       135 passed, 135 total
```

## E2E Result

Not passed in the Codex sandbox due environment listen restriction.

Observed:

```text
listen EPERM: operation not permitted 0.0.0.0
TypeError: Cannot read properties of null (reading 'port')
```

The new Favorite routes were mapped before the sandbox listen failure:

```text
Mapped {/api/v1/favorites, GET} route
Mapped {/api/v1/favorites/status, GET} route
Mapped {/api/v1/favorites/:id, GET} route
Mapped {/api/v1/favorites, POST} route
Mapped {/api/v1/favorites/:id, DELETE} route
```

The e2e test file was kept and not skipped.

## Whether Frontend Was Modified

No.

## Whether User Entity Was Added

No.

## Whether Authentication Was Added

No.

## Whether Permission System Was Added

No.

## Whether RecentUsage Was Added

No.

## Whether Search History Was Added

No.

## Whether File Upload Download Preview Was Added

No.

## Whether Object Storage Was Added

No.

## Whether Real Secrets Exist

No.

## Current Blocker

Only the Codex sandbox e2e listen restriction remains.

## Next Stage Recommendation

The next stage can implement `RecentUsage` or another explicitly approved module. Real authentication should remain a separate later stage so `userKey` can be provided by trusted request context instead of client input.

## Stage 15 Favorite 修正与重新验收结果

### 原报告中未明确的事项

原阶段报告未明确证明：

- 重复有效收藏应幂等返回现有 Favorite。
- 已软删除收藏应恢复原记录，而不是创建第二条记录。
- 并发 POST 导致 Prisma partial unique index 冲突时应安全回查。
- Favorite 日志不得记录完整 `userKey`。

本次只补齐以上行为，没有重做 Favorite 模块。

### 重复有效收藏幂等行为

`POST /api/v1/favorites` 收到相同 `userKey` 和 `knowledgePackageId` 时，如果已存在未软删除 Favorite：

- 不创建新记录。
- 不返回 `CONFLICT`。
- 直接返回现有 Favorite。
- 不增加 `version`。
- 不修改 `createdAt`。
- 记录幂等命中日志。

### 已软删除收藏恢复行为

如果同一 `userKey` 和 `knowledgePackageId` 只存在软删除 Favorite：

- 恢复原记录。
- `deletedAt` 设置为 `null`。
- `version` 自增。
- `updatedAt` 由 Prisma 更新。
- 保留原 `id`。
- 不调用 create。
- 不要求客户端提供旧 version。

### 恢复时 id 和 version 的变化

恢复保留原 Favorite `id`。

恢复后 `version = 原 version + 1`。

### 并发唯一约束冲突处理

`FavoriteService` 在 create 阶段只识别 Prisma `P2002` 唯一约束错误。

处理方式：

1. 捕获 `Prisma.PrismaClientKnownRequestError`。
2. 确认 `error.code === "P2002"`。
3. 重新查询当前有效 Favorite。
4. 如果存在，按幂等成功返回。
5. 如果仍不存在，返回安全内部错误，不伪造成功结果。

非 `P2002` Prisma 错误会继续抛出，不会被误判为重复收藏。

### Prisma 唯一错误识别方式

使用：

```text
error instanceof Prisma.PrismaClientKnownRequestError
AND error.code === "P2002"
```

没有把所有数据库异常都当成重复收藏。

### userKey 日志脱敏方式

日志不记录完整 `userKey`。

使用 Node.js 标准 `crypto`：

```text
SHA-256(userKey).slice(0, 12)
```

日志字段：

```text
userKeyHash=<12位十六进制摘要>
```

该摘要只用于日志关联，不作为真实用户 ID。

### 创建文件

本次修正未创建新文件。

### 修改文件

- `backend/src/modules/favorite/favorite.repository.ts`
- `backend/src/modules/favorite/favorite.service.ts`
- `backend/src/modules/favorite/favorite.service.spec.ts`
- `backend/test/favorite.e2e-spec.ts`
- `docs/backend/FAVORITE_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_15_FAVORITE_REPORT.md`

### db:generate 结果

Passed.

```text
pnpm db:generate
Generated Prisma Client (v6.19.3)
```

### build 结果

Passed.

```text
pnpm build
$ nest build
```

### typecheck 结果

Passed.

```text
pnpm typecheck
$ tsc --noEmit -p tsconfig.json
```

### lint 结果

Passed.

```text
pnpm lint
$ eslint "src/**/*.ts" "test/**/*.ts"
```

### 单元测试数量和结果

Passed.

```text
pnpm test
Test Suites: 19 passed, 19 total
Tests:       140 passed, 140 total
```

新增覆盖：

- 首次收藏创建成功。
- 重复有效收藏返回同一 id。
- 重复有效收藏不调用 create。
- 重复有效收藏不增加 version。
- 已软删除收藏恢复原 id。
- 恢复后 `deletedAt` 为 null。
- 恢复后 `version + 1`。
- 恢复时不调用 create。
- create 遇到 Prisma 唯一约束冲突后重新查询。
- 并发冲突后存在有效收藏时幂等返回。
- 并发冲突后仍无有效收藏时不伪造成功。
- Logger 不接收完整 userKey。
- Logger 使用哈希 userKey。
- 取消收藏原有 NOT_FOUND 与 VERSION_CONFLICT 继续通过。

### e2e 结果

Not passed in the Codex sandbox due environment listen restriction.

Observed:

```text
listen EPERM: operation not permitted 0.0.0.0
TypeError: Cannot read properties of null (reading 'port')
```

Favorite routes were mapped before the sandbox listen failure:

```text
Mapped {/api/v1/favorites, GET} route
Mapped {/api/v1/favorites/status, GET} route
Mapped {/api/v1/favorites/:id, GET} route
Mapped {/api/v1/favorites, POST} route
Mapped {/api/v1/favorites/:id, DELETE} route
```

The e2e test file was updated and kept. It covers:

- Duplicate POST idempotency.
- Restore after cancel.
- Restored Favorite keeps original id.
- Active list contains only one restored Favorite.
- Cancel still uses optimistic lock.

### 前端构建结果

Passed.

```text
pnpm run build
vite build completed
```

### 是否修改 Favorite Model

No.

### 是否修改旧 Migration

No.

### 是否新增 User

No.

### 是否实现认证或权限

No.

### 是否修改前端

No.

### Stage 15 是否最终通过验收

Yes.

`db:generate`、`build`、`typecheck`、`lint`、unit test 和前端构建均通过。

e2e 仅受 Codex 沙箱监听权限限制，测试文件已保留且 Favorite 路由完成映射。
