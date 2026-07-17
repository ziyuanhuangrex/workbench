# PackageFile Management Integration Spec

## Scope

Stage 34 connects the maintenance page package-file relation management flow to the existing backend PackageFile APIs.

This stage manages the relation between:

```text
KnowledgePackage -> PackageFile -> FileAsset
```

It does not implement file upload or FileAsset/FileVersion write flows.

## Included

- list PackageFile relation metadata for a KnowledgePackage
- bind an existing FileAsset to a KnowledgePackage
- update PackageFile display fields
- remove a PackageFile relation by soft delete
- reorder PackageFile relations
- preserve localStorage demo mode

## Excluded

- file upload
- object storage
- FileAsset create/update/delete integration
- FileVersion create/update/delete integration
- package restore
- physical delete
- backend schema or migration changes
- seed changes

## Backend APIs

Existing backend APIs:

```text
GET    /api/v1/package-files?knowledgePackageId=<id>
POST   /api/v1/package-files
PUT    /api/v1/package-files/:id
PATCH  /api/v1/package-files/:id/sort-order
DELETE /api/v1/package-files/:id?version=<number>
```

Permissions:

```text
package-file:read
package-file:create
package-file:update
package-file:delete
```

## API Mode Frontend Rule

In API mode, the maintenance page does not upload local files.

To add a package file relation, the administrator must provide an existing `fileAssetId`.

Reason:

- FileAsset and FileVersion write flows are intentionally outside Stage 34.
- Object storage is not integrated in this stage.
- PackageFile only represents the relation between a package and an existing file asset.

## Relation Version

PackageFile update, delete, and reorder all require the PackageFile relation `version`.

Because KnowledgePackage detail does not expose PackageFile version directly, API mode detail loading additionally reads:

```text
GET /api/v1/package-files?knowledgePackageId=<id>
```

The frontend merges relation metadata into each displayed file:

- `packageFileId`
- `fileAssetId`
- `version`
- `sortOrder`
- `isRequired`
- `note`

## Add Relation

Frontend maps a file draft to:

```json
{
  "knowledgePackageId": "package-id",
  "fileAssetId": "file-asset-id",
  "displayName": "display name",
  "sortOrder": 0,
  "isRequired": false,
  "note": "description",
  "createdBy": "owner-or-frontend-maintenance"
}
```

## Update Relation

Frontend maps relation edit to:

```json
{
  "displayName": "display name",
  "sortOrder": 0,
  "isRequired": false,
  "note": "description",
  "version": 1
}
```

## Remove Relation

Frontend calls:

```text
DELETE /api/v1/package-files/:id?version=<number>
```

This soft deletes the PackageFile relation only.

It does not delete:

- KnowledgePackage
- FileAsset
- FileVersion
- real file content

## Reorder Relation

Frontend calls one reorder request per relation:

```text
PATCH /api/v1/package-files/:id/sort-order
```

with:

```json
{
  "sortOrder": 0,
  "version": 1
}
```

## Local Demo Mode

localStorage mode keeps the existing local file metadata behavior.

API mode uses real PackageFile APIs.
