# Knowledge Package Delete API Integration Spec

## Scope

Stage 33 connects the maintenance page delete flow to the real backend KnowledgePackage Delete API.

This stage only implements KnowledgePackage soft delete integration.

Included:

- `DELETE /api/v1/knowledge-packages/:id?version=<number>`
- frontend API repository delete method
- frontend service delete path for API mode
- delete confirmation with package name and version impact
- localStorage delete compatibility
- list refresh after successful delete

Excluded:

- restore
- recycle bin
- batch delete
- PackageFile management
- FileAsset delete
- FileVersion delete
- upload, download, preview
- object storage
- Search API contract changes
- Detail API contract changes
- Prisma schema or migration changes
- seed changes

## Backend API

Endpoint:

```text
DELETE /api/v1/knowledge-packages/:id?version=<number>
```

Permission:

```text
knowledge-package:delete
```

Current backend behavior:

- requires `version`
- checks active package exists
- updates via `id + version + deletedAt = null`
- sets `deletedAt`
- increments `version`
- returns `204 No Content`

## Soft Delete Rule

KnowledgePackage delete is a soft delete.

It must not:

- physically delete KnowledgePackage
- physically delete PackageFile
- physically delete FileAsset
- physically delete FileVersion
- delete real files
- delete Product, BusinessScene, BusinessStage, or MaterialType

Deleted packages are excluded from Search and Detail because those read paths filter `deletedAt = null`.

## PackageFile Relation Rule

`PackageFile` has its own `deletedAt`, but Stage 33 does not cascade soft delete package-file relations.

Final rule for this stage:

- soft delete only KnowledgePackage
- keep PackageFile records unchanged
- keep FileAsset records unchanged
- keep FileVersion records unchanged

Reason:

- file assets may be shared
- relation data remains available for future restore or audit
- deleted package is no longer exposed by normal Search or Detail reads

## Optimistic Locking

Delete requires the current package `version`.

Rules:

- current version succeeds and increments version in database
- stale version returns `VERSION_CONFLICT`
- deleting an already deleted package returns `NOT_FOUND`

## Frontend API Mapping

The frontend calls:

```text
apiKnowledgePackageRepository.delete(id, { version })
```

which maps to:

```text
DELETE /knowledge-packages/:id?version=<number>
```

The maintenance list passes the full package item into the delete handler so the handler can read the latest available `version`.

## Confirmation Dialog

The delete confirmation displays:

- package name
- soft delete impact
- file asset / file version preservation
- current version used for optimistic locking

## Local Demo Mode

localStorage mode continues to delete from the local repository.

The service signature accepts `{ version }` in both modes so API and local call sites remain aligned.

## Error Handling

API request failures are converted into form-friendly failure objects:

- `401` unauthorized
- `403` forbidden
- `404` package not found or already deleted
- `VERSION_CONFLICT` stale version

The maintenance page keeps the user on the current list and shows a message on failure.
