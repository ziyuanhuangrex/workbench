# File Version Module Spec

## Module Scope

`FileVersion` represents immutable-style metadata for a historical version of a `FileAsset`.

This module stores version metadata only. It does not store binary file content and does not connect to object storage.

This stage does not implement:

- PackageFile
- KnowledgePackage to FileAsset relation
- Upload
- Download
- Preview
- Temporary signed URLs
- Object storage SDKs

## FileVersion and FileAsset Relation

`FileAsset` owns many `FileVersion` records.

Prisma relation:

- `FileAsset.versions FileVersion[]`
- `FileVersion.fileAsset FileAsset`

The database foreign key uses `ON DELETE RESTRICT`. `FileAsset` uses soft delete, so deleting a FileAsset must not physically cascade delete its versions.

## versionNumber vs version

`versionNumber` is the business file version number under one `FileAsset`.

Example:

- FileAsset A / versionNumber 1
- FileAsset A / versionNumber 2
- FileAsset B / versionNumber 1

`version` is the database optimistic lock value used for metadata update, delete, and setting current version.

They are intentionally separate.

## size API Rule

The database stores `size` as PostgreSQL `BIGINT` through Prisma `BigInt`.

The API accepts and returns `size` as a decimal string, for example:

```json
{
  "size": "9007199254740993"
}
```

This avoids `JSON.stringify` BigInt failures and avoids JavaScript safe-integer limits for large files.

## storageKey

`storageKey` is only metadata in this stage. It is a unique object locator string reserved for future object storage integration.

This module does not call BOS, S3, MinIO, local file storage, or any other storage SDK.

## Current Version Uniqueness

At most one active, non-deleted `FileVersion` can be current for one `FileAsset`.

The module enforces this in two layers:

1. Service transaction: clears existing active current versions for the same FileAsset before creating or setting a new current version.
2. PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "file_versions_one_current_active_per_asset_idx"
ON "file_versions"("fileAssetId")
WHERE "isCurrent" = true AND "deletedAt" IS NULL;
```

The partial unique index is PostgreSQL-specific and intentionally lives in migration SQL rather than Prisma schema.

## Creating a Current Version

When creating with `isCurrent=true`, the service runs one transaction:

1. Verify FileAsset exists and is not soft deleted.
2. Verify `versionNumber` is available under the FileAsset.
3. Verify `storageKey` is globally available.
4. Clear current versions under the same FileAsset.
5. Create the new FileVersion with `isCurrent=true`.

## Setting Current Version

`PATCH /api/v1/file-versions/:id/current` uses one transaction:

1. Load target FileVersion.
2. Validate optimistic lock `version`.
3. If already current, return idempotently without incrementing `version`.
4. Clear current versions under the same FileAsset.
5. Set target version current and increment optimistic lock `version`.

## Deleting Current Version

Soft deleting a current version sets:

- `deletedAt`
- `isCurrent=false`
- `version=version+1`

The module does not automatically choose another current version. A later explicit `PATCH current` call must select a new current version.

## Soft Delete

All default queries exclude records where `deletedAt` is not null.

Delete never physically removes the row.

## Optimistic Lock

Update, delete, and set-current require the current `version` value.

If the record exists but `version` does not match, the API returns `VERSION_CONFLICT`.

If the record no longer exists or is soft deleted, the API returns `NOT_FOUND`.

## Responsibilities

Controller:

- Route binding
- DTO binding

Service:

- Business rules
- Transactions
- Conflict handling
- BigInt response serialization
- Logger calls

Repository:

- Prisma access only
- No HTTP exceptions
- No response wrapping
- No object storage calls

## API

Base path:

```text
/api/v1/file-versions
```

Endpoints:

- `GET /file-versions`
- `GET /file-versions/:id`
- `POST /file-versions`
- `PUT /file-versions/:id`
- `DELETE /file-versions/:id?version=<number>`
- `PATCH /file-versions/:id/current`

## Future Work

Future stages may add:

- PackageFile
- File upload initialization
- Object storage adapter integration
- Preview and download URL generation
- FileVersion audit logs
