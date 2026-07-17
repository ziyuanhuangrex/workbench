# Knowledge Package Create API Integration Spec

## Scope

Stage 31 only connects KnowledgePackage creation from the maintenance page to the existing backend Create API.

Included:

- `POST /api/v1/knowledge-packages`
- API-mode frontend repository create method
- frontend service create method
- maintenance form validation for create
- API-mode list refresh after successful creation
- localStorage demo mode compatibility

Excluded:

- update
- delete
- package file management
- file upload, download, preview
- object storage
- search/detail API changes
- Prisma schema or migration changes
- seed changes

## Backend API

Endpoint:

```text
POST /api/v1/knowledge-packages
```

Request body:

```json
{
  "code": "manufacturing-demo-package",
  "name": "制造解决方案知识包",
  "description": "知识包说明",
  "owner": "解决方案组",
  "businessSceneId": "uuid",
  "businessStageId": "uuid",
  "productId": "uuid",
  "materialTypeId": "uuid",
  "status": "DRAFT",
  "isEnabled": true
}
```

Backend behavior:

- `code` must be unique.
- `name` is required.
- `businessSceneId`, `businessStageId`, `productId`, and `materialTypeId` must point to existing records.
- `status` uses the existing KnowledgePackage status values.
- Permission guard uses `knowledge-package:create`.
- The endpoint does not create files or package-file relations.

## Frontend API Mapping

The frontend maintenance form continues to use the current UI model and maps fields to backend API fields:

- `sceneId` -> `businessSceneId`
- `workflowStageId` -> `businessStageId`
- `workflowTaskId` -> `materialTypeId`
- `active` -> `ACTIVE`
- `archived` / `backup` -> `ARCHIVED`
- empty status -> `DRAFT`

API-mode creation uses:

```text
src/repositories/api/apiKnowledgePackageRepository.js
src/services/knowledgePackageService.js
src/hooks/useMaintenanceController.js
```

## Local Demo Mode

localStorage mode remains unchanged. It still uses the local repository path and keeps existing package/file demo behavior.

## Validation

Frontend create validation checks:

- code is required
- name is required
- product is required
- workflow stage is required
- workflow output/material type is required
- owner is required

Backend validation remains responsible for:

- UUID validity
- relation existence
- duplicate code
- permission checks

## Refresh Behavior

After a successful API-mode create:

- the created package is inserted into the maintenance list
- the maintenance page returns to the package list
- the current page is not fully reloaded

## Current Limitation

This stage does not implement update/delete API integration. Existing edit/delete UI paths remain outside Stage 31 scope.
