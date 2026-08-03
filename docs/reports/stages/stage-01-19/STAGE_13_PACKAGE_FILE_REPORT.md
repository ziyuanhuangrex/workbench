# Stage 13 Package File Relation Report

## Stage Goal

Stage 13 implements `PackageFile`, the relation module between `KnowledgePackage` and `FileAsset`.

This stage does not implement upload, download, preview, object storage, FileVersion relation, search, favorite, recent usage, users, roles, permissions, PackageMember, or Tag.

## Model

Added Prisma model:

- `PackageFile`

Fields:

- `id`
- `knowledgePackageId`
- `fileAssetId`
- `displayName`
- `sortOrder`
- `isRequired`
- `note`
- `createdBy`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## Relations

Added:

- `KnowledgePackage.packageFiles`
- `FileAsset.packageFiles`
- `PackageFile.knowledgePackage`
- `PackageFile.fileAsset`

No relation to `FileVersion` was added.

## Migration

Added independent migration:

- `backend/prisma/migrations/20260715080000_add_package_file/migration.sql`

No old migration was modified.

## Unique Constraint

Used PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "package_files_active_package_asset_unique_idx"
ON "package_files"("knowledgePackageId", "fileAssetId")
WHERE "deletedAt" IS NULL;
```

This enforces one active relation for the same package and file asset.

## DTO

Added:

- `CreatePackageFileDto`
- `UpdatePackageFileDto`
- `ListPackageFilesQueryDto`
- `PackageFileParamDto`
- `DeletePackageFileQueryDto`
- `ReorderPackageFileDto`

## API

Added:

- `GET /api/v1/package-files`
- `GET /api/v1/package-files/:id`
- `POST /api/v1/package-files`
- `PUT /api/v1/package-files/:id`
- `PATCH /api/v1/package-files/:id/sort-order`
- `DELETE /api/v1/package-files/:id?version=<number>`

## Repository

Added `PackageFileRepository`.

Repository only handles Prisma access.

## Service

Added `PackageFileService`.

Service handles:

- Add file asset to knowledge package.
- Validate active KnowledgePackage.
- Validate active FileAsset.
- Prevent duplicate active relation.
- Query package files.
- Query packages by file asset through list filters.
- Update relation metadata.
- Reorder by `sortOrder`.
- Soft delete relation.
- Optimistic lock handling.
- Logger calls.

## Logger

Reused `BackendLoggerService`.

## Validation

Reused global `ValidationPipe`.

## Soft Delete

PackageFile relation deletion sets `deletedAt` and increments `version`.

KnowledgePackage and FileAsset are not deleted.

## Optimistic Lock

Update, reorder, and delete require `version`.

Failures distinguish:

- `NOT_FOUND`
- `VERSION_CONFLICT`

## Created Files

- `backend/prisma/migrations/20260715080000_add_package_file/migration.sql`
- `backend/src/modules/package-file/dto/create-package-file.dto.ts`
- `backend/src/modules/package-file/dto/update-package-file.dto.ts`
- `backend/src/modules/package-file/dto/list-package-files-query.dto.ts`
- `backend/src/modules/package-file/dto/package-file-param.dto.ts`
- `backend/src/modules/package-file/dto/delete-package-file-query.dto.ts`
- `backend/src/modules/package-file/dto/reorder-package-file.dto.ts`
- `backend/src/modules/package-file/package-file.repository.ts`
- `backend/src/modules/package-file/package-file.service.ts`
- `backend/src/modules/package-file/package-file.controller.ts`
- `backend/src/modules/package-file/package-file.module.ts`
- `backend/src/modules/package-file/package-file.service.spec.ts`
- `backend/test/package-file.e2e-spec.ts`
- `docs/backend/PACKAGE_FILE_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_13_PACKAGE_FILE_REPORT.md`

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
Test Suites: 17 passed, 17 total
Tests:       110 passed, 110 total
```

## E2E Result

Not passed in the Codex sandbox due environment listen restriction.

Observed:

```text
listen EPERM: operation not permitted 0.0.0.0
TypeError: Cannot read properties of null (reading 'port')
```

The new PackageFile routes were mapped before the sandbox listen failure:

```text
Mapped {/api/v1/package-files, GET} route
Mapped {/api/v1/package-files/:id, GET} route
Mapped {/api/v1/package-files, POST} route
Mapped {/api/v1/package-files/:id, PUT} route
Mapped {/api/v1/package-files/:id/sort-order, PATCH} route
Mapped {/api/v1/package-files/:id, DELETE} route
```

The e2e test file was kept and not skipped.

## Frontend Build

Passed.

```text
pnpm run build
vite build completed
```

## Whether Real Migration Was Executed

No.

Migration SQL was created but not applied to a real database.

## Whether Real Database Was Connected

No.

## Whether FileVersion Relation Was Added

No.

PackageFile links to FileAsset only.

## Whether Object Storage Was Integrated

No.

## Whether Upload Download Preview Was Implemented

No.

## Whether Frontend Was Modified

No.

## Whether Real Secrets Exist

No.

## Current Blocker

Only the Codex sandbox e2e listen restriction remains.

## Next Stage Recommendation

The next stage can add package-file read models that include FileAsset and current FileVersion details, or continue toward file upload initialization, but only after explicit approval.
