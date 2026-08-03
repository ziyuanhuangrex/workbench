# Stage 12 File Version Report

## 1. Stage Goal

Stage 12 implements the `FileVersion` module.

This stage adds file version metadata for `FileAsset`, without implementing file upload, download, preview, object storage, PackageFile, or KnowledgePackage file relations.

## 2. FileVersion Model

Added Prisma model:

- `FileVersion`

Fields:

- `id`
- `fileAssetId`
- `versionNumber`
- `originalFilename`
- `extension`
- `mimeType`
- `size`
- `storageType`
- `storageKey`
- `checksum`
- `changeLog`
- `isCurrent`
- `createdBy`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. FileAsset Relation

Added only one reverse relation to `FileAsset`:

- `versions FileVersion[]`

No existing FileAsset field or API behavior was changed.

## 4. Fields and Constraints

Constraints:

- UUID primary key
- `fileAssetId + versionNumber` unique
- `storageKey` unique
- `fileAssetId + deletedAt` index
- `fileAssetId + isCurrent + deletedAt` index
- `deletedAt + createdAt` index
- Foreign key to `file_assets(id)` with `ON DELETE RESTRICT`

## 5. versionNumber and version

`versionNumber` is the business version number inside a FileAsset.

`version` is the database optimistic lock version.

They are different fields and serve different purposes.

## 6. size Type and API Serialization

Database:

- Prisma `BigInt`
- PostgreSQL `BIGINT`

API:

- Input uses decimal string
- Output uses decimal string

This prevents BigInt JSON serialization errors and supports large file sizes.

## 7. Migration

Added independent migration:

- `backend/prisma/migrations/20260715070000_add_file_version/migration.sql`

No old migration was modified.

## 8. Partial Unique Index

Adopted PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "file_versions_one_current_active_per_asset_idx"
ON "file_versions"("fileAssetId")
WHERE "isCurrent" = true AND "deletedAt" IS NULL;
```

This guarantees at most one active current version per FileAsset at the database level.

The Service also keeps transaction logic, so behavior is not only dependent on the database index.

## 9. DTO

Added:

- `CreateFileVersionDto`
- `UpdateFileVersionDto`
- `DeleteFileVersionQueryDto`
- `FileVersionParamDto`
- `ListFileVersionsQueryDto`
- `SetCurrentFileVersionDto`

## 10. API

Added:

- `GET /api/v1/file-versions`
- `GET /api/v1/file-versions/:id`
- `POST /api/v1/file-versions`
- `PUT /api/v1/file-versions/:id`
- `DELETE /api/v1/file-versions/:id?version=<number>`
- `PATCH /api/v1/file-versions/:id/current`

## 11. Repository

Added `FileVersionRepository`.

Repository responsibilities:

- Prisma access
- Count and list
- Active lookup
- FileAsset existence lookup
- Version number lookup
- Storage key lookup
- Create
- Optimistic lock update
- Soft delete
- Clear current
- Set current

Repository does not contain business logic and does not call object storage.

## 12. Service

Added `FileVersionService`.

Service responsibilities:

- Create version
- Validate FileAsset exists
- Validate `versionNumber`
- Validate `storageKey`
- Update metadata
- Set current
- Soft delete
- BigInt serialization
- Logger calls
- BusinessException mapping

## 13. Create Version Transaction

Creating a current version uses `DatabaseService.runInTransaction`.

Steps:

1. Validate FileAsset.
2. Validate version number.
3. Validate storage key.
4. Clear previous current versions if needed.
5. Create version.

## 14. Set Current Transaction

Setting current uses `DatabaseService.runInTransaction`.

Steps:

1. Load target version.
2. Validate optimistic lock.
3. Return idempotently if already current.
4. Clear other current versions under the same FileAsset.
5. Set target current and increment optimistic lock.

## 15. Current Idempotent Behavior

If target FileVersion is already current and the optimistic lock version matches, the service returns the current record without incrementing `version`.

## 16. Delete Current Rule

Deleting a current version:

- Soft deletes that version.
- Sets `isCurrent=false`.
- Does not automatically choose another current version.

## 17. Soft Delete

Soft delete uses `deletedAt`, sets `isCurrent=false`, and increments `version`.

## 18. Optimistic Lock

Update, delete, and set-current require `version`.

Failures distinguish:

- `NOT_FOUND`
- `VERSION_CONFLICT`

## 19. Exception Mapping

Uses existing `BusinessException` and error codes:

- FileAsset not found: `NOT_FOUND`
- FileVersion not found: `NOT_FOUND`
- versionNumber conflict: `CONFLICT`
- storageKey conflict: `CONFLICT`
- optimistic lock conflict: `VERSION_CONFLICT`
- Validation: `VALIDATION_ERROR`

## 20. Logger

Reused `BackendLoggerService`.

Logs include:

- FileVersion created
- FileVersion updated
- FileVersion set current
- FileVersion soft deleted

Logs do not include full request body, authorization data, cookies, database URL, secrets, or full storage credentials.

## 21. Created Files

- `backend/prisma/migrations/20260715070000_add_file_version/migration.sql`
- `backend/src/modules/file-version/dto/create-file-version.dto.ts`
- `backend/src/modules/file-version/dto/update-file-version.dto.ts`
- `backend/src/modules/file-version/dto/list-file-versions-query.dto.ts`
- `backend/src/modules/file-version/dto/file-version-param.dto.ts`
- `backend/src/modules/file-version/dto/delete-file-version-query.dto.ts`
- `backend/src/modules/file-version/dto/set-current-file-version.dto.ts`
- `backend/src/modules/file-version/file-version.repository.ts`
- `backend/src/modules/file-version/file-version.service.ts`
- `backend/src/modules/file-version/file-version.controller.ts`
- `backend/src/modules/file-version/file-version.module.ts`
- `backend/src/modules/file-version/file-version.service.spec.ts`
- `backend/test/file-version.e2e-spec.ts`
- `docs/backend/FILE_VERSION_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_12_FILE_VERSION_REPORT.md`

## 22. Modified Files

- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`

## 23. New Dependencies

None.

## 24. db:generate Result

Passed.

```text
pnpm db:generate
Generated Prisma Client (v6.19.3)
```

## 25. build Result

Passed.

```text
pnpm build
$ nest build
```

## 26. typecheck Result

Passed.

```text
pnpm typecheck
$ tsc --noEmit -p tsconfig.json
```

## 27. lint Result

Passed.

```text
pnpm lint
$ eslint "src/**/*.ts" "test/**/*.ts"
```

## 28. Unit Test Result

Passed.

```text
pnpm test
Test Suites: 16 passed, 16 total
Tests:       98 passed, 98 total
```

## 29. E2E Result

Not passed in the Codex sandbox due environment listen restriction.

Observed:

```text
listen EPERM: operation not permitted 0.0.0.0
TypeError: Cannot read properties of null (reading 'port')
```

The new FileVersion routes were mapped before the sandbox listen failure:

```text
Mapped {/api/v1/file-versions, GET} route
Mapped {/api/v1/file-versions/:id, GET} route
Mapped {/api/v1/file-versions, POST} route
Mapped {/api/v1/file-versions/:id, PUT} route
Mapped {/api/v1/file-versions/:id/current, PATCH} route
Mapped {/api/v1/file-versions/:id, DELETE} route
```

This is consistent with previous stages in the current sandbox. The e2e test file was kept and not skipped.

## 30. Whether Migration Was Actually Executed

No.

The migration SQL was created but not applied to a real database.

## 31. Whether Real Database Was Connected

No.

No `DATABASE_URL` was required for this stage verification.

## 32. Whether FileAsset Business Logic Was Modified

No.

Only the Prisma reverse relation `versions FileVersion[]` was added.

## 33. Whether PackageFile Was Added

No.

## 34. Whether Object Storage Was Integrated

No.

## 35. Whether Frontend Was Modified

No.

Frontend build was executed and passed:

```text
pnpm run build
vite build completed
```

## 36. Whether Real Secrets Exist

No.

No real keys, object storage credentials, SSO secrets, or database credentials were added.

## 37. Current Blockers

The only blocker is Codex sandbox e2e server listen restriction.

## 38. Next Stage Recommendation

Next stage can implement `PackageFile` as a relation between `KnowledgePackage` and file assets or versions, but should still avoid upload, download, preview, and object storage unless explicitly approved.
