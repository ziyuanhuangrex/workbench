# Recent Usage Module Spec

## Module Scope

`RecentUsage` records the knowledge packages recently used by a temporary user identifier.

This module only records usage of `KnowledgePackage`.

This stage does not implement:

- User entity
- Department, Role, Permission
- JWT, Session, Baidu SSO
- SearchHistory
- Recommendation
- Behavior tracking platform
- File upload, download, or preview
- Object storage
- OperationLog
- DownloadLog
- Redis
- Elasticsearch

## Temporary Identity Rule

The current system has no real authentication module.

Therefore, this stage uses `userKey` as a development-stage temporary identity input.

`userKey` may later be provided by Baidu SSO, an internal gateway, or an authentication adapter.

Future authentication stages should remove client-controlled identity input and read `userKey` from request identity context.

This module does not store passwords, tokens, cookies, SSO tickets, or session data.

## Recent Usage Target

Only `KnowledgePackage` can be recorded as recently used.

This module does not use generic `resourceType` / `resourceId` polymorphic usage design.

Reason:

- Current frontend recent usage primarily serves quick return to knowledge packages.
- Database foreign key constraint remains clear.
- Multi-resource recent usage can be designed later if required.

## Prisma Model

Added:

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

## Relation Design

Relations:

- `KnowledgePackage.recentUsages RecentUsage[]`
- `RecentUsage.knowledgePackage KnowledgePackage`

There is no relation to User.

The foreign key uses `ON DELETE RESTRICT`.

## Unique Constraint

The same active userKey can have only one active RecentUsage for the same KnowledgePackage.

Implemented with PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "recent_usages_active_user_package_unique_idx"
ON "recent_usages"("userKey", "knowledgePackageId")
WHERE "deletedAt" IS NULL;
```

This allows a previously cleared relation to be restored later.

## useCount Rule

`useCount` starts at `1`.

Each repeated access increments `useCount` by `1`.

The migration adds a database check constraint:

```sql
CHECK ("useCount" >= 1)
```

## Record Rule

`POST /recent-usages` records usage for the same `userKey` and `knowledgePackageId`.

If no record exists:

- Create a new RecentUsage.
- Set `lastUsedAt` to now.
- Set `useCount` to `1`.
- Set `version` to `1`.

If an active record exists:

- Update `lastUsedAt`.
- Increment `useCount`.
- Increment `version`.
- Return the same record id.

If a soft-deleted record exists:

- Restore the original record.
- Set `deletedAt` to `null`.
- Update `lastUsedAt`.
- Reset `useCount` to `1`.
- Increment `version`.
- Return the same record id.

Reason:

- Soft delete means the user actively cleared the recent usage record.
- A later visit starts a new usage cycle.
- The previous cycle's `useCount` is not continued.

## Transaction Boundary

Recording recent usage runs inside `DatabaseService.runInTransaction`.

The following operations share one transaction boundary:

- Validate active KnowledgePackage.
- Find existing RecentUsage.
- Create, touch, or restore the RecentUsage.
- Find records beyond the user limit.
- Soft-delete excess records.
- Return the final RecentUsage record.

The `P2002` concurrency recovery path also touches the active record and prunes excess records inside a transaction.

## Concurrent Record Rule

The PostgreSQL partial unique index remains the final concurrency guard.

If create encounters Prisma unique constraint error `P2002`:

- The service re-queries the active RecentUsage.
- If an active record exists, it touches that record.
- If no active record exists, it returns a safe internal error and does not fake success.

Other Prisma errors are not treated as duplicate recent usage.

## User Limit Rule

Each user keeps at most 50 active recent usage records.

After every record/touch/restore operation, the service soft-deletes active records beyond the newest 50 by `lastUsedAt`.

The frontend may display fewer records, such as 5, without changing backend storage behavior.

## Soft Delete

Clearing one recent usage sets `deletedAt` and increments `version`.

Clearing all recent usage for one user bulk sets `deletedAt` and increments `version`.

The related KnowledgePackage is not modified.

Soft-deleted KnowledgePackage records are not returned by normal recent usage queries.

## Optimistic Lock

Clearing one recent usage requires `version`.

If the record exists but the version does not match, the API returns `VERSION_CONFLICT`.

If the record does not exist or is soft deleted, the API returns `NOT_FOUND`.

Bulk clearing by user does not require per-record version because it is a user-level cleanup action.

## userKey Logging

The database stores the original `userKey`, but logs never include the raw `userKey`.

RecentUsage logs include only a short SHA-256 digest:

```text
userKeyHash=<first 12 hex chars>
```

This hash is only for log correlation and is not a user identity.

## API

Base path:

```text
/api/v1/recent-usages
```

Endpoints:

- `GET /recent-usages`
- `GET /recent-usages/:id`
- `POST /recent-usages`
- `DELETE /recent-usages?userKey=<userKey>`
- `DELETE /recent-usages/:id?version=<number>`

## Query

List query supports:

- `page`
- `pageSize`
- `userKey`
- `knowledgePackageId`
- `keyword`
- `sortBy`
- `sortOrder`

`keyword` searches active KnowledgePackage `code` and `name`.

## Responsibilities

Controller:

- Route and DTO binding.

Service:

- Validate active KnowledgePackage before recording.
- Normalize `userKey` by trimming.
- Record first usage.
- Touch repeated active usage.
- Restore soft-deleted usage.
- Handle unique conflict safely.
- Enforce user-level record limit.
- Query recent usage list.
- Clear one recent usage.
- Clear all recent usages for one user.
- Distinguish `NOT_FOUND` and `VERSION_CONFLICT`.
- Logger calls with hashed userKey.

Repository:

- Prisma data access only.
- No HTTP exception.
- No response wrapping.
- No authentication logic.
- No business decisions.

## Future Work

Future stages may add:

- Real identity context from Baidu SSO.
- Permission-aware recent usage listing.
- File-level recent usage as a separately designed module.
- Analytics read model.
