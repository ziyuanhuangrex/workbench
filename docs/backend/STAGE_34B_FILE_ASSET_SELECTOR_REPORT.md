# Stage 34B FileAsset Selector Integration Report

## Stage Goal

Complete the API-mode maintenance-page loop for adding existing FileAsset records to a KnowledgePackage through PackageFile relations.

## Execution Scope

Implemented:

- FileAsset list API repository method.
- FileAsset list service path.
- FileAsset selector modal.
- Maintenance controller state for FileAsset search, pagination, selection and relation creation.
- API-mode `添加已有文件` flow.
- Duplicate selection prevention for already linked FileAsset records.
- Frontend tests for FileAsset API repository.
- Documentation.

Not implemented:

- File upload.
- Object storage.
- FileAsset create/update/delete integration.
- FileVersion create/update/delete integration.
- Preview/download.
- Schema changes.
- Migration changes.
- Seed changes.

## Backend Check

Existing backend capability was reused:

- `GET /api/v1/file-assets`
- `POST /api/v1/package-files`
- `GET /api/v1/package-files`
- `PUT /api/v1/package-files/:id`
- `PATCH /api/v1/package-files/:id/sort-order`
- `DELETE /api/v1/package-files/:id`

No backend code was modified in this stage.

## Frontend Changes

Added:

- `src/components/maintenance/FileAssetSelectorModal.jsx`
- `src/repositories/api/apiFileRepository.test.js`

Modified:

- `src/repositories/api/apiFileRepository.js`
- `src/services/fileService.js`
- `src/hooks/useMaintenanceController.js`
- `src/pages/MaintenancePage.jsx`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/styles.css`

Stage 34A files remain part of the current working tree and are still required for PackageFile relation operations.

## User Flow

In API mode:

1. Open a saved knowledge package in the maintenance page.
2. Open `包内文件`.
3. Click `添加已有文件`.
4. Search existing FileAsset records.
5. Select one non-linked FileAsset.
6. Confirm.
7. Frontend calls PackageFile create API.
8. Current package detail refreshes and the linked file appears.

## Duplicate Handling

The selector disables FileAsset records whose id already exists in current package documents as `fileAssetId`.

Backend PackageFile uniqueness remains the final concurrent-safety guard.

## Permissions

Expected permissions:

- `file-asset:read`
- `package-file:create`

The frontend continues to use the shared `apiClient` authentication header provider. Components do not manually add `x-dev-user`.

## Validation Results

Frontend:

- `pnpm test`: passed, 61 tests.
- `pnpm run build`: passed.

Backend:

- `pnpm db:generate`: passed.
- `pnpm build`: passed.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed, 35 suites and 317 tests.
- `pnpm test:e2e`: failed in the Codex sandbox because Supertest cannot listen on `0.0.0.0` (`listen EPERM`). The failure is environmental and not related to Stage 34B code changes.

## Schema / Migration / Seed

- Prisma schema modified: no.
- New migration created: no.
- Seed modified: no.

## Stage 34B Result

Stage 34B implementation is complete at code level.

Full browser and e2e verification requires a local environment that permits Nest/Supertest to bind a test HTTP server.

## Next Stage Suggestion

The next stage can implement FileAsset creation or upload initialization only after explicit approval. Stage 34B intentionally stops at selecting existing FileAsset records and creating PackageFile relations.
