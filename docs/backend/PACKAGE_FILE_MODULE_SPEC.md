# Package File Relation Module Spec

## Module Scope

`PackageFile` links `KnowledgePackage` and `FileAsset`.

This module models the stable relationship between a knowledge package and a file asset. It does not link directly to `FileVersion`.

This stage does not implement:

- File upload
- File download
- File preview
- Object storage
- FileVersion relation
- Search
- Favorite
- RecentUsage
- User, Role, Permission
- PackageMember
- Tag

## Relation Design

Relations:

- `KnowledgePackage.packageFiles PackageFile[]`
- `FileAsset.packageFiles PackageFile[]`
- `PackageFile.knowledgePackage KnowledgePackage`
- `PackageFile.fileAsset FileAsset`

`PackageFile` intentionally references `FileAsset`, not `FileVersion`.

Reason:

- KnowledgePackage needs a stable file asset relationship.
- FileAsset can have multiple FileVersion records.
- Uploading a new version later should not change package membership.
- Current version selection remains the responsibility of the FileVersion module.

## Prisma Model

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

## Unique Constraint

The same active FileAsset can only appear once in the same active KnowledgePackage.

Implemented with PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "package_files_active_package_asset_unique_idx"
ON "package_files"("knowledgePackageId", "fileAssetId")
WHERE "deletedAt" IS NULL;
```

This allows a previously removed relation to be created again later.

## Soft Delete

Deleting a PackageFile relation sets `deletedAt` and increments `version`.

The related KnowledgePackage and FileAsset are not deleted.

## Optimistic Lock

Update, reorder, and delete require `version`.

If the relation exists but the version does not match, the API returns `VERSION_CONFLICT`.

If the relation does not exist or is soft deleted, the API returns `NOT_FOUND`.

## API

Base path:

```text
/api/v1/package-files
```

Endpoints:

- `GET /package-files`
- `GET /package-files/:id`
- `POST /package-files`
- `PUT /package-files/:id`
- `PATCH /package-files/:id/sort-order`
- `DELETE /package-files/:id?version=<number>`

## Query

List query supports:

- `page`
- `pageSize`
- `knowledgePackageId`
- `fileAssetId`
- `isRequired`
- `keyword`
- `sortBy`
- `sortOrder`

Use cases:

- Query files inside one knowledge package: `knowledgePackageId`
- Query packages containing one file asset: `fileAssetId`

## Responsibilities

Controller:

- Route and DTO binding.

Service:

- Validate KnowledgePackage exists and is not soft deleted.
- Validate FileAsset exists and is not soft deleted.
- Prevent duplicate active relation.
- Normalize empty `displayName` and `note` to null.
- Update metadata.
- Reorder relation.
- Soft delete relation.
- Distinguish NOT_FOUND and VERSION_CONFLICT.
- Logger calls.

Repository:

- Prisma data access only.
- No HTTP exception.
- No response wrapping.
- No object storage.

## Future Work

Future stages may add:

- Package file relation display with current FileVersion.
- Batch reorder.
- Package file audit logs.
- Permission-aware package file listing.
