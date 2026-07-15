# Favorite Module Spec

## Module Scope

`Favorite` represents the relationship between a temporary user identifier and a `KnowledgePackage`.

This module only supports favoriting knowledge packages.

This stage does not implement:

- User entity
- Department, Role, Permission
- JWT, Session, Baidu SSO
- RecentUsage
- Search history
- Recommendation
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

## Favorite Target

Only `KnowledgePackage` can be favorited.

This module does not use generic `resourceType` / `resourceId` polymorphic favorite design.

Reason:

- Current business need is knowledge package favorite.
- Database foreign key constraint remains clear.
- Multi-resource favorite can be designed later if required.

## Prisma Model

Added:

- `Favorite`

Fields:

- `id`
- `userKey`
- `knowledgePackageId`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## Relation Design

Relations:

- `KnowledgePackage.favorites Favorite[]`
- `Favorite.knowledgePackage KnowledgePackage`

There is no relation to User.

The foreign key uses `ON DELETE RESTRICT`.

## Unique Constraint

The same active userKey can favorite the same active KnowledgePackage only once.

Implemented with PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "favorites_active_user_package_unique_idx"
ON "favorites"("userKey", "knowledgePackageId")
WHERE "deletedAt" IS NULL;
```

This allows a user to favorite the same package again after a previous favorite relation has been soft deleted.

## Soft Delete

Canceling a favorite sets `deletedAt` and increments `version`.

The related KnowledgePackage is not modified.

Soft-deleted KnowledgePackage records are not returned by normal favorite list or favorite status queries.

## Idempotent Create

`POST /favorites` is idempotent for the same `userKey` and `knowledgePackageId`.

If an active Favorite already exists:

- No new record is created.
- The existing Favorite is returned.
- `id` is unchanged.
- `createdAt` is unchanged.
- `version` is unchanged.

## Restore Rule

If the same `userKey` and `knowledgePackageId` only has a soft-deleted Favorite:

- The original Favorite is restored.
- `deletedAt` is set to `null`.
- `version` is incremented.
- `updatedAt` is updated by Prisma.
- The original `id` is preserved.
- No second historical row is created.

The client does not need to provide the old version to restore.

## Concurrent Create Rule

The PostgreSQL partial unique index remains the final concurrency guard.

If create encounters Prisma unique constraint error `P2002`:

- The service re-queries the active Favorite.
- If an active Favorite exists, it returns that record idempotently.
- If no active Favorite exists, it returns a safe internal error and does not fake success.

Other Prisma errors are not treated as duplicate favorite.

## userKey Logging

The database stores the original `userKey`, but logs never include the raw `userKey`.

Favorite logs include only a short SHA-256 digest:

```text
userKeyHash=<first 12 hex chars>
```

This hash is only for log correlation and is not a user identity.

## Optimistic Lock

Canceling a favorite requires `version`.

If the favorite relation exists but the version does not match, the API returns `VERSION_CONFLICT`.

If the favorite relation does not exist or is soft deleted, the API returns `NOT_FOUND`.

## API

Base path:

```text
/api/v1/favorites
```

Endpoints:

- `GET /favorites`
- `GET /favorites/status`
- `GET /favorites/:id`
- `POST /favorites`
- `DELETE /favorites/:id?version=<number>`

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

Status query supports:

- `userKey`
- `knowledgePackageId`

## Responsibilities

Controller:

- Route and DTO binding.

Service:

- Validate active KnowledgePackage before create.
- Normalize `userKey` by trimming.
- Prevent duplicate active favorite.
- Query favorite list.
- Query favorite status.
- Soft delete favorite relation.
- Distinguish `NOT_FOUND` and `VERSION_CONFLICT`.
- Logger calls.

Repository:

- Prisma data access only.
- No HTTP exception.
- No response wrapping.
- No authentication logic.

## Future Work

Future stages may add:

- Real identity context from Baidu SSO.
- Permission-aware favorite listing.
- Favorite count read model.
- RecentUsage as a separate module.
