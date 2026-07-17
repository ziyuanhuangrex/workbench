# Knowledge Package Update API Integration Spec

## Scope

Stage 32 connects the maintenance page edit flow to the existing backend KnowledgePackage Update API.

Included:

- `PUT /api/v1/knowledge-packages/:id`
- frontend API repository update method
- frontend service update path for API mode
- edit form detail loading before editing in API mode
- optimistic lock `version` submission
- version-conflict error display path
- localStorage edit compatibility

Excluded:

- delete integration
- package-file management integration
- file upload, download, preview
- object storage
- Search API rule changes
- detail API contract changes
- Prisma schema or migration changes
- seed changes

## Backend API

Endpoint:

```text
PUT /api/v1/knowledge-packages/:id
```

Permission:

```text
knowledge-package:update
```

The existing backend update API accepts:

- `name`
- `description`
- `owner`
- `businessSceneId`
- `businessStageId`
- `productId`
- `materialTypeId`
- `status`
- `isEnabled`
- `sortOrder`
- `version`

KnowledgePackage `code` is immutable after creation.

Update API does not accept:

- `code`
- `id`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `files`
- `PackageFile`
- `FileAsset`
- `FileVersion`

Because the global ValidationPipe uses whitelist mode with `forbidNonWhitelisted`, a request body containing `code` is rejected with `VALIDATION_ERROR` instead of being silently ignored.

## Optimistic Locking

The backend update path uses:

```text
id + version + deletedAt = null
```

When no row is updated:

- missing package returns `NOT_FOUND`
- stale version returns `VERSION_CONFLICT`

The frontend edit form stores `version` from the package detail response and sends it back with the update payload.

## Frontend API Mapping

The frontend maintenance model is mapped to backend API fields:

- `sceneId` -> `businessSceneId`
- `workflowStageId` -> `businessStageId`
- `workflowTaskId` -> `materialTypeId`
- `active` -> `ACTIVE`
- `archived` / `backup` -> `ARCHIVED`
- `version` -> `version`

The frontend update payload never includes:

- `code`
- `documents`
- `files`

API-mode update uses:

```text
src/repositories/api/apiKnowledgePackageRepository.js
src/services/knowledgePackageService.js
src/hooks/useMaintenanceController.js
```

## Edit Detail Loading

In API mode, opening a package for edit now reads:

```text
GET /api/v1/knowledge-packages/:id
```

The returned detail is mapped to the maintenance form. The material type is converted into the maintenance workflow output key:

```text
businessStageId:materialTypeId
```

This keeps the existing workflow output selector compatible with backend MaterialType records.

## Code Field In Edit Form

The maintenance edit form still displays the knowledge package `code`, but the input is read-only once the package has been saved.

Create mode still requires and sends `code`.

## Local Demo Mode

localStorage mode still uses the local repository update path and keeps existing demo behavior, but update payloads also strip `code`, `documents`, and `files` to keep API and local semantics aligned.

## Error Handling

API request failures are converted into form-friendly failure objects:

- `VERSION_CONFLICT` is displayed as a save failure message
- `NOT_FOUND` is displayed as a save/detail load failure
- `FORBIDDEN` and `UNAUTHORIZED` are propagated through the existing API error classes and displayed by the maintenance page

## Current Limitations

This stage does not implement:

- delete API integration
- package-file API integration
- file upload or object storage
- browser E2E verification when PostgreSQL is unavailable
