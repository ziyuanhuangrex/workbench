# File Asset Module Spec

## Module Scope

FileAsset is the backend file metadata module. It stores metadata required to identify and manage file assets, but it does not store file content and does not connect to object storage.

This stage does not implement:

- FileVersion
- PackageFile
- KnowledgePackage to FileAsset relation
- Upload
- Download
- Preview
- Object storage adapters

## Prisma Model

`FileAsset` fields:

- `id`
- `name`
- `originalFilename`
- `extension`
- `mimeType`
- `size`
- `storageType`
- `storageKey`
- `checksum`
- `status`
- `owner`
- `description`
- `isEnabled`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

`storageKey` is a unique metadata key for future object storage lookup. In this stage it is only a string and is not used for real file operations.

## API

Base path:

```text
/api/v1/file-assets
```

Endpoints:

- `GET /file-assets`
- `GET /file-assets/:id`
- `POST /file-assets`
- `PUT /file-assets/:id`
- `DELETE /file-assets/:id?version=<number>`

## Query

List query supports:

- `page`
- `pageSize`
- `keyword`
- `status`
- `isEnabled`
- `sortBy`
- `sortOrder`

`keyword` searches:

- `name`
- `originalFilename`
- `description`
- `storageKey`

## Validation

DTO validation uses the existing global `ValidationPipe`.

## Soft Delete

Deletion writes `deletedAt` and increments `version`. Records are not physically removed.

## Optimistic Lock

Update and delete require `version`. When the version does not match, the module returns `VERSION_CONFLICT`.

## Repository Boundary

`FileAssetRepository` only wraps Prisma access and does not contain business rules.

## Service Boundary

`FileAssetService` handles:

- CRUD orchestration
- Storage key uniqueness check
- Soft delete
- Optimistic lock handling
- Logger calls

## Future Stages

Future stages can add:

- FileVersion
- PackageFile relation
- Upload initialization
- Object storage adapters
- Preview and download URL generation
