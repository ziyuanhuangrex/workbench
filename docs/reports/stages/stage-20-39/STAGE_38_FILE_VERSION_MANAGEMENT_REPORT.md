# Stage 38 FileVersion File Version Management Report

## 1. Stage Goal

Stage 38 adds FileVersion version-management capabilities on top of the Stage 36 upload foundation and Stage 37 protected download/preview foundation.

The stage scope includes:

- uploading a new file as a new `FileAsset` with an initial `FileVersion`;
- automatically binding a newly uploaded file to the currently edited `KnowledgePackage` in API mode;
- uploading a new version for an existing `FileAsset` through `UploadSession.targetFileAssetId`;
- uploading the first real server-backed version for a metadata-only `FileAsset`;
- backend-generated `versionNumber` values;
- automatic current-version replacement when a new version is completed;
- listing all active versions of a `FileAsset`;
- previewing and downloading historical versions through protected APIs;
- setting a historical version as the current version;
- enforcing at most one active current version per `FileAsset`.

The stage does not implement public URLs, object storage, signed URLs, CDN delivery, sharing links, online editing, Office inline preview, file diffing, version deletion/restore UI, virus scanning, range requests, package-level ACL, or cloud SDK integration.

## 2. Pre-development Inspection

Reviewed the related Stage 34A, Stage 34B, Stage 35, Stage 36, Stage 36B, and Stage 37 documents and code paths, especially:

- `docs/reports/stages/stage-20-39/STAGE_34_PACKAGE_FILE_MANAGEMENT_REPORT.md`
- `docs/reports/stages/stage-20-39/STAGE_34B_FILE_ASSET_SELECTOR_REPORT.md`
- `docs/reports/stages/stage-20-39/STAGE_35_FILE_ASSET_CREATE_REPORT.md`
- `docs/reports/stages/stage-20-39/STAGE_36_FILE_UPLOAD_FOUNDATION_REPORT.md`
- `docs/reports/stages/stage-20-39/STAGE_36B_FILE_UPLOAD_HARDENING_REPORT.md`
- `docs/reports/stages/stage-20-39/STAGE_37_FILE_DOWNLOAD_PREVIEW_REPORT.md`
- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260717200000_file_version_management/migration.sql`
- `backend/src/modules/file-asset/`
- `backend/src/modules/file-version/`
- `backend/src/modules/file-upload/`
- `backend/src/adapters/storage/`
- `src/repositories/repositoryFactory.js`
- `src/repositories/api/apiFileRepository.js`
- `src/repositories/local/localFileRepository.js`
- `src/services/fileService.js`
- `src/hooks/useMaintenanceController.js`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/FileUploadModal.jsx`

Findings:

- `FileAsset` is the stable logical file asset.
- `FileVersion.isCurrent=true` is the current-version marker used by Stage 37 download/preview.
- `UploadSession` owns staged upload completion and now carries optional version targeting data.
- `LocalStorageAdapter` owns server-side storage resolution and streaming; frontend callers must not submit `storageKey`, `objectKey`, public URLs, or local filesystem paths.
- `FileAccessLog` already exists from Stage 37 and is reused for historical preview/download access records.
- The browser acceptance blocker was caused by the local frontend running in `localStorage` mode. In that mode, Stage 38 API-only real upload/version buttons are intentionally hidden and real upload is unavailable.

## 3. Architecture Decision

Version management uses the `FileAsset + FileVersion` model:

- `FileAsset` is referenced by package-file relations and search results.
- `FileVersion` stores version content metadata including `versionNumber`, `storageType`, `storageKey`, `checksum`, `changeLog`, and `isCurrent`.
- Current version is represented by `FileVersion.isCurrent=true`.
- The frontend submits only `FileAsset` id and `FileVersion` id values.
- The frontend does not submit or depend on `storageKey`, `objectKey`, public URL, external URL, or filesystem path for version access.
- Uploading a new version is represented by `UploadSession.targetFileAssetId`.
- `UploadSession.changeLog` is persisted to the created `FileVersion.changeLog`.

This keeps storage server-owned and preserves the Stage 37 security model for both current and historical content access.

## 4. Upload New File with Initial Version

In API mode, package-file maintenance exposes a real upload entry named `上传新文件`.

Flow:

1. User opens `PackageFileEditor` for a saved `KnowledgePackage`.
2. User clicks `上传新文件`.
3. `FileUploadModal` collects a browser `File`, display name, description, and optional initial `changeLog`.
4. Frontend calls upload initiation without `targetFileAssetId`.
5. Backend creates an `UploadSession` for a new logical file asset.
6. Frontend uploads binary content to the upload-session content endpoint.
7. Frontend completes the upload session.
8. Backend creates a new `FileAsset` and its initial `FileVersion` in server-controlled storage.
9. Frontend automatically creates a `PackageFile` relation from the current knowledge package to the returned `FileAsset`.
10. Frontend refreshes package detail so the uploaded file appears immediately.

This entry is distinct from metadata-only package-file relation creation. The UI says `新增元数据关系` only maintains metadata/relation data and does not upload content.

## 5. Upload New Version for Existing FileAsset

For each package-file card in API mode, `PackageFileEditor` exposes:

- `上传新版本` for content-backed assets;
- `上传首个真实版本` for metadata-only/no-current-version assets.

Existing-file version upload flow:

1. User clicks the file-card action.
2. `FileUploadModal` opens in existing-asset mode.
3. User selects a new local file and fills `版本变更说明`.
4. Frontend calls `initiateFileUpload()` with `targetFileAssetId`, `changeLog`, filename, MIME type, size, and extension.
5. Backend completes the upload in a transaction.
6. Backend generates the next `versionNumber`.
7. Previous current version is retained as history.
8. New version becomes the only current version.
9. Frontend refreshes package detail and refreshes the version list when the panel is open.

Frontend tests verify `targetFileAssetId` and `changeLog` are sent to `/file-uploads/initiate`.

## 6. Metadata-only First Real Version

Metadata-only `FileAsset` records may exist from earlier metadata/external-link maintenance flows.

Before first real upload:

- preview is unavailable;
- download is disabled or rejected as content unavailable;
- UI says file content has not been uploaded to the server;
- frontend does not create an empty Blob or fake successful download.

In API mode, metadata-only cards expose `上传首个真实版本`. The flow uses `targetFileAssetId` to attach uploaded content to the existing `FileAsset`.

After completion:

- backend creates a real `FileVersion`;
- the new version is marked `isCurrent=true`;
- the `FileAsset` current metadata is updated;
- preview/download become available for allowlisted content types.

## 7. Version Number Generation

`versionNumber` is generated by the backend. The frontend does not submit it during upload completion.

The service calculates the next version number from existing active versions of the target `FileAsset` and increments the current maximum. Database constraints provide protection:

- `@@unique([fileAssetId, versionNumber])` prevents duplicate version numbers.
- Concurrent attempts that calculate the same next number cannot both persist.
- Persistence failures are treated as backend consistency/storage errors rather than trusting frontend-supplied values.

## 8. Current Version Switching

New uploaded versions automatically become current versions.

Rules:

- old current version is not deleted;
- old current version remains available as history;
- new version is marked `isCurrent=true`;
- other active versions under the same `FileAsset` are marked `isCurrent=false`.

Historical version current-switching uses:

```http
PATCH /api/v1/file-versions/:id/current
```

Behavior:

1. Load active target version.
2. If already current, return idempotently.
3. In a transaction, clear current markers for the same `fileAssetId`.
4. Set target version as current with optimistic version checking.
5. Return the updated version.

The service does not expose normal metadata editing of `isCurrent`.

## 9. Database Constraint

Stage 38 migration:

```text
backend/prisma/migrations/20260717200000_file_version_management/migration.sql
```

Adds:

- `upload_sessions.targetFileAssetId`
- `upload_sessions.changeLog`
- `upload_sessions_targetFileAssetId_idx`
- `file_versions_single_current_active_idx`

Partial unique index:

```sql
CREATE UNIQUE INDEX IF NOT EXISTS "file_versions_single_current_active_idx"
ON "file_versions"("fileAssetId")
WHERE "isCurrent" = true AND "deletedAt" IS NULL;
```

It protects the invariant that each `FileAsset` can have at most one non-deleted current version. No historical migration was modified by this finalization pass.

## 10. Version List API

Version list API is exposed by the FileVersion module and consumed by `listFileVersions`.

Behavior:

- filter by `fileAssetId`;
- optionally filter by `isCurrent`;
- support keyword matching for version filename/change-log fields;
- default sort by `versionNumber` descending;
- return active versions only;
- include `isCurrent` marker on each item.

Frontend behavior:

- clicking `版本` calls `listFileVersions`;
- current version is marked by `当前版本`;
- clicking `收起版本` hides the panel.

## 11. Historical Version Download API

Historical download path:

```http
GET /api/v1/file-assets/:id/versions/:versionId/download
```

Behavior follows Stage 37 current-version download, except it resolves the specified `versionId`.

Rules:

- authentication is required;
- `file-asset:read` is required;
- `versionId` must belong to the specified `FileAsset`;
- metadata-only or missing object content is rejected;
- content is streamed through `LocalStorageAdapter`;
- storage keys are never exposed;
- `FileAccessLog` is written after authorization/object validation passes.

The frontend calls this endpoint through `downloadFileVersion(file, version)` and does not call the current-version endpoint for historical rows.

## 12. Historical Version Preview API

Historical preview path:

```http
GET /api/v1/file-assets/:id/versions/:versionId/preview
```

Behavior follows Stage 37 current-version preview, except it resolves the specified `versionId`.

Preview MIME allowlist is inherited from Stage 37:

- `application/pdf`
- `image/png`
- `image/jpeg`
- `image/gif`
- `text/plain`

Unsupported inline types return `UNSUPPORTED_PREVIEW_TYPE`. The controller sets inline response headers, `nosniff`, and private no-store cache semantics.

## 13. Authentication and Permission

All version-management APIs require authentication.

Permissions:

- version list and historical preview/download require read permission such as `file-asset:read`;
- setting current version requires the FileVersion write/update permission configured by the module/controller permission metadata;
- upload initiation/content/complete follows the existing authenticated upload permission model.

There is no anonymous download, public URL, or permanent browser-visible storage path.

Development identity for local acceptance:

```text
VITE_AUTH_PROVIDER=development
VITE_DEV_USERNAME=dev-system-admin
```

## 14. Access Logging and Operation Logging

Historical preview/download reuse Stage 37 `FileAccessLog`:

- `userId`
- `fileAssetId`
- `fileVersionId`
- `action` (`DOWNLOAD` / `PREVIEW`)
- `requestId`
- `success`
- `failureCode`
- `createdAt`

This stage did not add a separate `OperationLog` model/table.

Precise status:

- download/preview access is captured in `FileAccessLog`;
- version creation and current-switching are logged through backend service logs;
- upload-version and set-current do not yet have a dedicated business operation audit table.

## 15. Frontend Repository and Service

Frontend API repository/service additions:

- `listFileVersions`
- `setCurrentFileVersion`
- `previewFileVersion`
- `downloadFileVersion`

Upload initiation supports:

- `targetFileAssetId`
- `changeLog`

Relevant files:

- `src/repositories/api/apiFileRepository.js`
- `src/repositories/local/localFileRepository.js`
- `src/services/fileService.js`
- `src/repositories/interfaces/fileRepository.js`

Local repository behavior is intentionally conservative: localStorage mode returns explicit failures for real upload and historical access instead of pretending success.

## 16. Frontend Interaction

Package-file maintenance UI is implemented in:

```text
src/components/maintenance/PackageFileEditor.jsx
```

Actual API-mode buttons:

- top-level `上传新文件` for real server upload and automatic package binding;
- top-level `添加已有文件` for binding an existing `FileAsset`;
- file-card `上传新版本` for content-backed assets;
- file-card `上传首个真实版本` for metadata-only/no-current-version assets;
- file-card `版本` / `收起版本` for version panel toggle;
- version-row `预览`;
- version-row `下载`;
- version-row `设为当前` for non-current versions.

Mode differences:

- API mode: real upload/version features are shown.
- localStorage mode: UI states that `新增包内文件/选择文件` only records metadata/external links and does not upload to the server.

The manual acceptance blocker came from development config defaulting to local mode. This pass changes local development config to:

```text
.env.development
VITE_ENABLE_MOCK_API=false
VITE_DATA_SOURCE=api
VITE_FILE_UPLOAD_MODE=server
```

Restart Vite after changing these values.

## 17. Metadata-only Frontend Handling

Metadata-only files without real content are handled explicitly:

- preview/download are unavailable when no server-backed current version exists;
- disabled download buttons explain `文件内容尚未上传到服务器`;
- metadata-only/no-current-version file cards expose `上传首个真实版本` in API mode;
- localStorage mode does not fake upload success;
- localStorage mode does not create empty Blob downloads;
- UI copy no longer suggests selecting a local file in the metadata form equals server upload.

## 18. Error Handling

Stable error cases covered or preserved include:

- `UNAUTHORIZED`
- `FORBIDDEN`
- `NOT_FOUND`
- `FILE_CONTENT_NOT_AVAILABLE`
- `FILE_CURRENT_VERSION_NOT_FOUND`
- `FILE_VERSION_NOT_FOUND`
- `FILE_VERSION_CONSISTENCY_ERROR`
- `UNSUPPORTED_PREVIEW_TYPE`
- `FILE_STORAGE_OBJECT_NOT_FOUND`
- `FILE_STORAGE_SIZE_MISMATCH`
- `FILE_STORAGE_FAILED`

The frontend maps API failures to user-facing messages and does not silently degrade into fake URL/download behavior for server-backed paths.

## 19. Tests Added

Backend coverage already present from Stage 38 implementation includes:

- upload service tests for new `FileAsset + FileVersion` creation;
- upload service tests for existing `targetFileAssetId` version upload;
- current-version replacement behavior;
- FileVersion service tests for setting current version transaction behavior;
- historical preview/download coverage from the access-service extension;
- e2e compatibility repairs around authenticated FileVersion tests.

Frontend tests added or extended:

- `src/repositories/api/apiFileRepository.test.js`
  - verifies existing-file upload initiation sends `targetFileAssetId` and `changeLog`;
  - verifies historical preview/download call `/file-assets/:id/versions/:versionId/preview|download`;
  - verifies set-current calls `/file-versions/:id/current`.
- `src/components/maintenance/FileUploadModal.test.js`
  - verifies modal copy distinguishes real upload from package-file relation creation;
  - verifies modal copy explains initial version creation and new-version current replacement.
- `src/components/maintenance/PackageFileEditor.test.js`
  - verifies API-mode UI contains `上传新文件`, `上传新版本`, `上传首个真实版本`, `版本/收起版本`, and `设为当前`;
  - verifies localStorage-mode copy says it does not upload to the server and does not create real `FileVersion` records.
- Existing `src/repositories/local/localFileRepository.test.js`
  - verifies localStorage repository does not fake real upload success.

## 20. Validation Results

Frontend:

```text
pnpm test
```

Result:

```text
passed, 75 tests
```

```text
pnpm run build
```

Result:

```text
passed, Vite build completed in 160ms
```

Backend:

```text
cd backend && pnpm prisma format
```

Result: passed, schema formatted.

```text
cd backend && pnpm db:generate
```

Result: passed, Prisma Client v6.19.3 generated.

```text
cd backend && pnpm build
```

Result: passed.

```text
cd backend && pnpm typecheck
```

Result: passed.

```text
cd backend && pnpm lint
```

Result: passed.

```text
cd backend && pnpm test
```

Result:

```text
passed, 41 test suites, 367 tests
```

```text
cd backend && pnpm prisma migrate status
```

Result on the current local database:

```text
22 migrations found in prisma/migrations
Following migration have not yet been applied:
20260717200000_file_version_management
```

Because the migration is pending, the chained `pnpm test:e2e` command was not executed after `migrate status`. Apply the migration before E2E/browser acceptance:

```bash
cd backend && pnpm prisma migrate dev
```

or for non-development deployment:

```bash
cd backend && pnpm prisma migrate deploy
```

## 21. Files Added

Files added by Stage 38 implementation/finalization:

- `backend/prisma/migrations/20260717200000_file_version_management/migration.sql`
- `src/components/maintenance/PackageFileEditor.test.js`

## 22. Files Modified

Files modified by this finalization pass:

- `.env.development`
- `src/repositories/api/apiFileRepository.test.js`
- `src/components/maintenance/FileUploadModal.test.js`
- `docs/reports/stages/stage-20-39/STAGE_38_FILE_VERSION_MANAGEMENT_REPORT.md`

Relevant Stage 38 implementation files already present in the worktree include:

- `backend/prisma/schema.prisma`
- `backend/src/modules/file-upload/dto/initiate-file-upload.dto.ts`
- `backend/src/modules/file-upload/file-upload.repository.ts`
- `backend/src/modules/file-upload/file-upload.service.ts`
- `backend/src/modules/file-upload/file-upload.service.spec.ts`
- `backend/src/modules/file-asset/file-asset-access.repository.ts`
- `backend/src/modules/file-asset/file-asset-access.service.ts`
- `backend/src/modules/file-asset/file-asset.controller.ts`
- `src/repositories/api/apiFileRepository.js`
- `src/repositories/local/localFileRepository.js`
- `src/services/fileService.js`
- `src/hooks/useMaintenanceController.js`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/FileUploadModal.jsx`
- `src/mappers/knowledgePackageDetailMapper.js`
- `src/utils/fileUtils.js`
- `src/styles.css`

The current worktree also contains unrelated/pre-existing modifications from earlier stages and E2E compatibility work. They were not reverted or deleted by this pass.

## 23. Schema / Migration / Seed Status

Schema status:

- `UploadSession.targetFileAssetId` exists.
- `UploadSession.changeLog` exists.
- `FileVersion.isCurrent` remains the current-version marker.
- `FileVersion.fileAssetId + versionNumber` unique constraint remains in place.

Migration status:

- Stage 38 migration file exists: `20260717200000_file_version_management`.
- The migration adds upload-session target/change-log fields and `file_versions_single_current_active_idx`.
- Historical migrations were not modified by this finalization pass.

Seed status:

- No seed change was made in this finalization pass.
- Existing seed/demo data may include metadata-only and multi-version examples depending on local database state.

Local database status:

- `pnpm prisma migrate status` reports `20260717200000_file_version_management` is not yet applied to the current local PostgreSQL database.
- Browser acceptance should be run only after applying this migration.

## 24. Known Limitations

Stage 38 still does not support:

- object storage adapters;
- signed URLs;
- public sharing links;
- CDN distribution;
- byte-range requests and resumable downloads;
- Office inline preview;
- version diff/comparison;
- version deletion/restore UI;
- package-level ACL;
- virus scanning;
- full transfer-completion auditing;
- dedicated OperationLog table for version operations;
- browser-side editing/merge workflows.

## 25. Local Manual Verification

Before verification:

1. Apply pending migration:

   ```bash
   cd backend && pnpm prisma migrate dev
   ```

2. Start backend API.
3. Ensure frontend development config is API mode:

   ```text
   VITE_ENABLE_MOCK_API=false
   VITE_DATA_SOURCE=api
   VITE_FILE_UPLOAD_MODE=server
   VITE_AUTH_PROVIDER=development
   VITE_DEV_USERNAME=dev-system-admin
   ```

4. Restart Vite.

Browser acceptance steps:

1. Open `http://localhost:5173`.
2. Login/use development identity `dev-system-admin`.
3. Open `资料维护`.
4. Select an existing knowledge package.
5. Open the package-file tab.
6. Confirm top action shows `上传新文件`.
7. Upload a `.txt` or `.pdf` file.
8. Confirm upload creates `FileAsset + FileVersion`.
9. Confirm new file is automatically added to the current package.
10. Click current file `预览`.
11. Click current file `下载`.
12. Click file-card `上传新版本`.
13. Upload a second version and fill `changeLog`.
14. Confirm new version becomes current.
15. Click `版本`.
16. Confirm current and historical versions are listed.
17. Click historical version `预览`.
18. Click historical version `下载`.
19. Click historical version `设为当前`.
20. Confirm only one version is current.
21. Return to search page and confirm current-version metadata is synchronized.
22. Pick or create a metadata-only file asset.
23. Confirm preview/download are unavailable before content exists.
24. Click `上传首个真实版本`.
25. Upload real content and confirm preview/download become available.
26. Verify a user without required file permissions receives forbidden behavior.

## 26. Stage 38 Result

Completed:

- API-mode real upload entry is available from package-file maintenance.
- New file upload creates server-backed content and can be automatically bound to the current package.
- Existing `FileAsset` upload uses `targetFileAssetId` and `changeLog`.
- Metadata-only cards expose `上传首个真实版本` in API mode.
- Version panel exposes list, preview, download, and set-current operations.
- Historical preview/download use `/file-assets/:id/versions/:versionId/preview|download`.
- localStorage mode does not pretend to support real upload or historical version access.
- `.env.development` now defaults to API/server upload mode for Stage 38 browser acceptance.
- Frontend tests and build pass.
- Backend format/generate/build/typecheck/lint/unit tests pass.

Not yet fully accepted:

- Local database has not applied migration `20260717200000_file_version_management` according to `pnpm prisma migrate status`.
- Backend E2E and browser manual acceptance must be rerun after migration application.
- This report does not claim Stage 38 is fully browser-accepted until section 25 is completed successfully.

## 27. Next Stage Suggestion

Recommended next stages:

- object storage adapter support;
- signed URL and short-lived access-token design;
- version diff/comparison;
- version deletion and restore with current-version safety rules;
- byte-range download support;
- package-level ACL;
- virus scanning before upload completion;
- dedicated operation/audit log for upload-version and set-current events;
- CDN/public sharing design if external distribution becomes required.
