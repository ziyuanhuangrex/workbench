# Stage 16 Recent Usage Module Report

## Stage Goal

Stage 16 implements `RecentUsage`, the recent knowledge package usage module.

This stage only records recent usage of `KnowledgePackage` by a temporary `userKey`.

This stage does not implement real User, JWT, Session, Baidu SSO, Department, Role, Permission, SearchHistory, Recommendation, behavior tracking platform, file upload, file download, file preview, object storage, OperationLog, DownloadLog, Redis, Elasticsearch, Swagger, Docker, Nginx, or Kubernetes.

## Model

Added Prisma model:

- `RecentUsage`

Fields:

- `id`
- `userKey`
- `knowledgePackageId`
- `lastUsedAt`
- `useCount`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## Relation

Added:

- `KnowledgePackage.recentUsages`
- `RecentUsage.knowledgePackage`

No User relation was added.

No polymorphic resource usage model was added.

## Temporary Identity

`userKey` is used as a development-stage temporary identity input.

The module does not store passwords, tokens, cookies, SSO tickets, or session data.

Future authentication stages should provide `userKey` from request identity context instead of client-controlled input.

## Migration

Added independent migration:

- `backend/prisma/migrations/20260715100000_add_recent_usage/migration.sql`

No old migration was modified.

## Unique Constraint

Used PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "recent_usages_active_user_package_unique_idx"
ON "recent_usages"("userKey", "knowledgePackageId")
WHERE "deletedAt" IS NULL;
```

This prevents duplicate active recent usage records for the same userKey and KnowledgePackage.

## useCount Constraint

Added database check constraint:

```sql
CHECK ("useCount" >= 1)
```

## DTO

Added:

- `RecordRecentUsageDto`
- `ListRecentUsagesQueryDto`
- `RecentUsageParamDto`
- `DeleteRecentUsageQueryDto`
- `ClearRecentUsagesQueryDto`

## API

Added:

- `GET /api/v1/recent-usages`
- `GET /api/v1/recent-usages/:id`
- `POST /api/v1/recent-usages`
- `DELETE /api/v1/recent-usages?userKey=<userKey>`
- `DELETE /api/v1/recent-usages/:id?version=<number>`

## Repository

Added:

- `RecentUsageRepository`

Repository only handles Prisma access.

It does not contain HTTP exceptions, authentication, response wrapping, or business rules.

## Service

Added:

- `RecentUsageService`

Service handles:

- Record first usage.
- Validate active KnowledgePackage before recording.
- Touch repeated active usage.
- Restore soft-deleted usage.
- Increment `useCount`.
- Update `lastUsedAt`.
- Handle Prisma unique conflict safely.
- Enforce user-level record limit.
- List recent usage records.
- Clear one recent usage with optimistic lock.
- Clear all active recent usages for one user.
- Logger calls with hashed userKey.

## Repeated Access Behavior

If the same `userKey` and `knowledgePackageId` already has an active RecentUsage:

- No new record is created.
- The existing record is updated.
- `lastUsedAt` is updated.
- `useCount` increments by 1.
- `version` increments by 1.
- The original `id` is preserved.

## Restore Behavior

If the same `userKey` and `knowledgePackageId` only has a soft-deleted RecentUsage:

- The original record is restored.
- `deletedAt` is set to null.
- `lastUsedAt` is updated.
- `useCount` increments by 1.
- `version` increments by 1.
- The original `id` is preserved.
- No second row is created.

## Concurrency Handling

The partial unique index remains the final concurrency guard.

`RecentUsageService` only treats Prisma `P2002` as a unique conflict.

On `P2002`:

1. Re-query active RecentUsage.
2. If found, touch that record.
3. If still not found, return a safe internal error.

Other Prisma errors are not treated as duplicate usage.

## User-level Limit

Each user keeps at most 50 active recent usage records.

After recording, touching, or restoring, the service soft-deletes records beyond the newest 50 by `lastUsedAt`.

## Logger

Reused `BackendLoggerService`.

Logs do not include raw `userKey`.

Logs include:

```text
userKeyHash=<first 12 chars of SHA-256>
```

## Validation

Reused global `ValidationPipe`.

Validation includes:

- `userKey` trim and length validation.
- UUID validation.
- Pagination validation.
- Sort whitelist.
- Version validation for single delete.

## Soft Delete

Single clear sets `deletedAt` and increments `version`.

Bulk clear by user sets `deletedAt` and increments `version` for all active records of that user.

The related KnowledgePackage is not modified.

Normal recent usage queries exclude soft-deleted RecentUsage records and soft-deleted KnowledgePackage records.

## Optimistic Lock

Single delete requires `version`.

Failures distinguish:

- `NOT_FOUND`
- `VERSION_CONFLICT`

## Created Files

- `backend/prisma/migrations/20260715100000_add_recent_usage/migration.sql`
- `backend/src/modules/recent-usage/dto/record-recent-usage.dto.ts`
- `backend/src/modules/recent-usage/dto/list-recent-usages-query.dto.ts`
- `backend/src/modules/recent-usage/dto/recent-usage-param.dto.ts`
- `backend/src/modules/recent-usage/dto/delete-recent-usage-query.dto.ts`
- `backend/src/modules/recent-usage/dto/clear-recent-usages-query.dto.ts`
- `backend/src/modules/recent-usage/recent-usage.repository.ts`
- `backend/src/modules/recent-usage/recent-usage.service.ts`
- `backend/src/modules/recent-usage/recent-usage.controller.ts`
- `backend/src/modules/recent-usage/recent-usage.module.ts`
- `backend/src/modules/recent-usage/recent-usage.service.spec.ts`
- `backend/test/recent-usage.e2e-spec.ts`
- `docs/backend/RECENT_USAGE_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_16_RECENT_USAGE_REPORT.md`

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

Passed.

```text
pnpm lint
$ eslint "src/**/*.ts" "test/**/*.ts"
```

## Unit Test Result

Passed.

```text
pnpm test
Test Suites: 20 passed, 20 total
Tests:       156 passed, 156 total
```

## E2E Result

Not passed in the Codex sandbox due environment listen restriction.

Observed:

```text
listen EPERM: operation not permitted 0.0.0.0
TypeError: Cannot read properties of null (reading 'port')
```

The new RecentUsage routes were mapped before the sandbox listen failure:

```text
Mapped {/api/v1/recent-usages, GET} route
Mapped {/api/v1/recent-usages/:id, GET} route
Mapped {/api/v1/recent-usages, POST} route
Mapped {/api/v1/recent-usages, DELETE} route
Mapped {/api/v1/recent-usages/:id, DELETE} route
```

The e2e test file was kept and not skipped.

## Frontend Build

Passed.

```text
pnpm run build
vite build completed
```

## Whether Frontend Was Modified

No.

## Whether User Entity Was Added

No.

## Whether Authentication Was Added

No.

## Whether Permission System Was Added

No.

## Whether SearchHistory Was Added

No.

## Whether Recommendation Was Added

No.

## Whether Behavior Tracking Platform Was Added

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

The next stage can implement another explicitly approved module. Real authentication should remain a separate later stage so `userKey` can be provided by trusted request context instead of client input.

## Stage 16 RecentUsage 修正与重新验收结果

### 原恢复规则偏差

原实现中，恢复已软删除 RecentUsage 时执行：

```text
useCount = 原值 + 1
```

这与本阶段确认的语义不一致。

软删除表示用户主动清除了最近使用记录，再次访问应视为新的使用周期。

### 修正后的恢复规则

恢复已软删除 RecentUsage 时：

- 保留原 `id`。
- `deletedAt = null`。
- `lastUsedAt = 当前时间`。
- `useCount = 1`。
- `version = 原 version + 1`。
- `updatedAt` 由 Prisma 自动更新。

### touch 与 restore 的区别

有效记录重复访问 touch：

- 保留原 `id`。
- 更新 `lastUsedAt`。
- `useCount + 1`。
- `version + 1`。

已软删除记录 restore：

- 保留原 `id`。
- `deletedAt = null`。
- 更新 `lastUsedAt`。
- `useCount = 1`。
- `version + 1`。

### 恢复后 useCount

恢复后 `useCount` 固定为 `1`。

不会延续清除前的历史累计值。

### 事务边界

`RecentUsageService.record` 已调整为使用 `DatabaseService.runInTransaction`。

同一事务边界内完成：

1. 验证 KnowledgePackage。
2. 查询现有 RecentUsage。
3. create / touch / restore。
4. 查询该 userKey 超过 50 条的记录。
5. 软删除超出部分。
6. 返回最终 RecentUsage。

没有创建 TransactionManager、Repository Factory 或额外依赖。

### 50 条限制执行时机

以下路径都会执行 50 条限制：

- 首次 create 后。
- 有效记录 touch 后。
- 已软删除记录 restore 后。
- P2002 并发恢复成功后。

### P2002 后的限制处理

如果 create 遇到 Prisma `P2002`：

1. 在新事务中重新查询有效 RecentUsage。
2. 查到后 touch。
3. 在同一事务中执行 50 条限制。
4. 如果仍查不到有效记录，不伪造成功，返回安全内部错误。

### 50 条限制细节

- 每个 `userKey` 最多保留 50 条 `deletedAt = null` 的 RecentUsage。
- 淘汰按 `lastUsedAt` 倒序保留最新 50 条。
- 超出部分使用软删除。
- 淘汰记录 `version + 1`。
- 不删除 KnowledgePackage。
- 不影响其他 userKey。
- 限制值集中在 `MAX_RECENT_USAGE_PER_USER = 50`。

### 修改文件

- `backend/src/modules/recent-usage/recent-usage.repository.ts`
- `backend/src/modules/recent-usage/recent-usage.service.ts`
- `backend/src/modules/recent-usage/recent-usage.service.spec.ts`
- `backend/test/recent-usage.e2e-spec.ts`
- `docs/backend/RECENT_USAGE_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_16_RECENT_USAGE_REPORT.md`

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
Test Suites: 20 passed, 20 total
Tests:       156 passed, 156 total
```

测试继续覆盖：

- 有效记录重复访问 `useCount + 1`。
- 已软删除记录恢复保留原 id。
- 恢复后 `deletedAt = null`。
- 恢复后 `useCount = 1`。
- 恢复后 `version + 1`。
- create / touch / restore 后执行 50 条限制。
- P2002 并发 touch 后执行 50 条限制。
- 淘汰与写入使用同一事务调用路径。
- 淘汰只按当前 userKey 查找超限记录。
- 淘汰记录使用软删除并增加 version。

### e2e 结果

Not passed in the Codex sandbox due environment listen restriction.

Observed:

```text
listen EPERM: operation not permitted 0.0.0.0
TypeError: Cannot read properties of null (reading 'port')
```

RecentUsage routes were mapped before the sandbox listen failure:

```text
Mapped {/api/v1/recent-usages, GET} route
Mapped {/api/v1/recent-usages/:id, GET} route
Mapped {/api/v1/recent-usages, POST} route
Mapped {/api/v1/recent-usages, DELETE} route
Mapped {/api/v1/recent-usages/:id, DELETE} route
```

The e2e test file was updated and kept. It includes:

- 创建记录。
- 清除记录。
- 再次 POST 恢复。
- 恢复后 id 不变。
- 恢复后 `useCount = 1`。

### 前端构建结果

Passed.

```text
pnpm run build
vite build completed
```

### 是否修改 Model

No.

### 是否修改旧 Migration

No.

### 是否修改 Favorite

No.

### 是否新增 User

No.

### 是否实现认证或权限

No.

### 是否修改前端

No.

### Stage 16 是否最终通过验收

Yes.

`db:generate`、`build`、`typecheck`、`lint`、unit test 和前端构建均通过。

e2e 仅受 Codex 沙箱监听权限限制，测试文件已保留且 RecentUsage 路由完成映射。
