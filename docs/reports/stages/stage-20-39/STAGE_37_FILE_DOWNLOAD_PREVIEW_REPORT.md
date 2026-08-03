# Stage 37 File Download, Preview and Access Logging Report

## 1. Stage Goal

Stage 37 adds secure file download, safe inline preview, and access logging for existing `FileAsset` records. The stage is limited to reading already-created file content through the existing local storage adapter. It does not implement public URLs, object storage, upload changes, package-file auto creation, file restore, sharing, CDN, range requests, or cloud SDK integration.

## 2. Pre-development Inspection

Reviewed the required Stage 34A, Stage 34B, Stage 35, Stage 36, and Stage 36B reports, plus the current code paths for:

- `backend/prisma/schema.prisma`
- `backend/src/modules/file-asset/`
- `backend/src/modules/file-version/`
- `backend/src/modules/file-upload/`
- `backend/src/adapters/storage/`
- `src/repositories/api/apiFileRepository.js`
- `src/services/fileService.js`
- `src/services/apiClient.js`
- `src/components/result/ResultPanel.jsx`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/hooks/useMaintenanceController.js`

Findings:

- `FileAsset` and `FileVersion` already exist.
- `FileVersion.isCurrent=true` is the current-version marker.
- Stage 36 local storage already stores binary content under server-controlled `storageKey`.
- No reusable `DownloadLog`, `OperationLog`, or `AuditLog` model existed.
- Existing frontend buttons still depended on URL/open-link behavior and did not call protected file download APIs.

## 3. Architecture Decision

Download and preview are implemented as protected `FileAsset` operations:

- `GET /api/v1/file-assets/:id/download`
- `GET /api/v1/file-assets/:id/preview`

The frontend submits only the `FileAsset` id. It never submits `storageKey`, server paths, local storage paths, or object-storage keys.

Because no access log model existed, Stage 37 adds a minimal `FileAccessLog` model and an independent migration. This records successful download/preview checks without changing existing file/package business models.

## 4. Download API

Path:

```http
GET /api/v1/file-assets/:id/download
```

Behavior:

1. Authentication Guard resolves `CurrentUser`.
2. Permission Guard enforces `file-asset:read`.
3. Controller passes `fileAssetId`, `currentUser`, and `requestId` to `FileAssetAccessService`.
4. Service finds the active `FileAsset` and exactly one active current `FileVersion`.
5. Service validates storage type, storage key, object existence, and size consistency.
6. Service opens a `ReadStream` through `LocalStorageAdapter.openReadStream()`.
7. Controller sets safe response headers and pipes the stream.

The file is streamed; it is not read fully into backend memory.

## 5. Preview API

Path:

```http
GET /api/v1/file-assets/:id/preview
```

Behavior is the same as download except:

- `Content-Disposition` uses `inline`.
- MIME type must be in the preview allowlist.
- Unsafe formats such as Office files, archives, HTML, SVG, JavaScript, executable content, or unknown binary are not inlined.

## 6. Current FileVersion Resolution

Current version resolution uses:

```text
FileAsset.id = :id
FileAsset.deletedAt = null
FileVersion.fileAssetId = FileAsset.id
FileVersion.deletedAt = null
FileVersion.isCurrent = true
```

Rules:

- Zero current versions: `FILE_CURRENT_VERSION_NOT_FOUND`.
- More than one current version: `FILE_VERSION_CONSISTENCY_ERROR`.
- The service does not pick a random version in inconsistent data.

## 7. Storage Adapter Changes

`StorageAdapter` now includes:

```ts
openReadStream(storageKey): Promise<ReadStream>
```

`LocalStorageAdapter.openReadStream()`:

- Reuses the existing root-boundary resolution logic.
- Rejects absolute paths, `..`, Windows-drive paths, NUL bytes, backslashes, and URL-encoded traversal.
- Rejects directories and symlinks.
- Returns a Node `ReadStream` only for regular files inside the configured storage root.

## 8. Streaming Strategy

The controller pipes the `ReadStream` directly to Express `Response`.

If the stream emits an error after headers are sent, the service logs the failure and the response is destroyed. The code does not attempt to send a JSON error after streaming has begun.

## 9. Response Headers

Both download and preview set:

- `Content-Type`
- `Content-Length`
- `Content-Disposition`
- `X-Content-Type-Options: nosniff`
- `Cache-Control: private, no-store`

Download uses `attachment`; preview uses `inline`.

Chinese filenames are supported with RFC 5987 `filename*`. An ASCII fallback `filename` is also provided. CRLF and path separators are removed before header construction to prevent header injection and path leakage.

## 10. Preview MIME Allowlist

Allowed inline preview MIME types:

- `application/pdf`
- `image/png`
- `image/jpeg`
- `image/gif`
- `text/plain`

Frontend preview button visibility follows the same safe set by MIME type or extension.

## 11. Metadata-only Handling

Metadata-only records are not treated as downloadable content.

Backend behavior:

- `FileAsset.storageType = METADATA_ONLY` returns `FILE_CONTENT_NOT_AVAILABLE`.
- Missing current version returns `FILE_CURRENT_VERSION_NOT_FOUND`.
- Missing storage object returns `FILE_STORAGE_OBJECT_NOT_FOUND`.
- Size mismatch returns `FILE_STORAGE_SIZE_MISMATCH`.

Frontend behavior:

- Metadata-only rows show disabled preview/download affordances unless a legacy URL exists.
- The UI message says the file content has not been uploaded to the server.
- The frontend does not create empty Blob downloads for failed API responses.

## 12. Authentication and Permission

Both endpoints use existing global authentication plus:

```text
file-asset:read
```

No anonymous download endpoint was added.
No public or permanent URL is returned.
No storage path is exposed to frontend callers.

## 13. Access Logging

Added `FileAccessLog`:

- `id`
- `userId`
- `fileAssetId`
- `fileVersionId`
- `action` (`DOWNLOAD` / `PREVIEW`)
- `requestId`
- `success`
- `failureCode`
- `createdAt`

A successful log is written after all permission/object/metadata checks pass and before the stream is returned. This proves the server authorized and started the response, but it does not prove the browser fully received the file. Full-transfer proof would require stream completion tracking or lower-level delivery telemetry in a later stage.

Log write failure is logged server-side and does not block an otherwise valid download/preview.

## 14. Error Handling

Covered stable error cases include:

- `UNAUTHORIZED`
- `FORBIDDEN`
- `NOT_FOUND`
- `FILE_CONTENT_NOT_AVAILABLE`
- `FILE_CURRENT_VERSION_NOT_FOUND`
- `FILE_VERSION_CONSISTENCY_ERROR`
- `UNSUPPORTED_PREVIEW_TYPE`
- `FILE_STORAGE_OBJECT_NOT_FOUND`
- `FILE_STORAGE_SIZE_MISMATCH`
- `FILE_STORAGE_FAILED`

Global exception handling still returns unified JSON errors before streaming starts.

## 15. Frontend Repository and Service

Updated:

- `apiClient.download()` / `requestBlob()` for binary responses.
- `apiFileRepository.downloadFileAsset()`.
- `apiFileRepository.previewFileAsset()`.
- `fileService.downloadFileAsset()`.
- `fileService.previewFileAsset()`.

The API repository calls:

```text
/file-assets/:fileAssetId/download
/file-assets/:fileAssetId/preview
```

It does not send `storageKey`, `objectKey`, or filesystem paths.

## 16. Frontend Interaction

Updated:

- Search result package file rows now expose `预览` for safe types and `下载` for content-backed files.
- Maintenance package-file rows expose the same actions.
- Blob URLs are created only after successful responses and are revoked after use.
- localStorage mode remains compatible and does not pretend to have real server content.

## 17. Tests Added

Backend:

- `LocalStorageAdapter.openReadStream()` regular file and unsafe object tests.
- `content-disposition` filename sanitization and RFC 5987 tests.
- `FileAssetAccessService` tests for:
  - successful stream descriptor and access log
  - unsupported preview MIME
  - metadata-only rejection
  - multiple current versions rejection
  - size mismatch rejection

Frontend:

- `apiFileRepository` test verifies download/preview call the unified API client using only `fileAssetId` and do not submit `storageKey`/`objectKey`.

## 18. Validation Results

Frontend:

```text
pnpm test: passed, 69 tests
pnpm run build: passed
```

Backend:

```text
pnpm prisma format: passed
pnpm db:generate: passed
pnpm build: passed
pnpm typecheck: passed
pnpm lint: passed
pnpm test: passed, 39 suites / 342 tests
pnpm test:e2e: failed before business assertions because PostgreSQL at localhost:5432 was unreachable
pnpm prisma migrate status: failed because PostgreSQL/schema engine could not reach the configured database
```

The e2e output showed the new routes were registered:

```text
/api/v1/file-assets/:id/download
/api/v1/file-assets/:id/preview
```

But tests did not reach Stage 37 business assertions due the local database connection failure.

## 19. Files Added

- `backend/prisma/migrations/20260717190000_add_file_access_log/migration.sql`
- `backend/src/modules/file-asset/file-asset-access.repository.ts`
- `backend/src/modules/file-asset/file-asset-access.service.ts`
- `backend/src/modules/file-asset/file-asset-access.service.spec.ts`
- `backend/src/modules/file-asset/utils/content-disposition.util.ts`
- `backend/src/modules/file-asset/utils/content-disposition.util.spec.ts`
- `docs/reports/stages/stage-20-39/STAGE_37_FILE_DOWNLOAD_PREVIEW_REPORT.md`

## 20. Files Modified

- `backend/prisma/schema.prisma`
- `backend/src/adapters/storage/storage-adapter.interface.ts`
- `backend/src/adapters/storage/local-storage.adapter.ts`
- `backend/src/adapters/storage/local-storage.adapter.spec.ts`
- `backend/src/common/constants/error-codes.ts`
- `backend/src/modules/file-asset/file-asset.controller.ts`
- `backend/src/modules/file-asset/file-asset.module.ts`
- `src/services/apiClient.js`
- `src/repositories/interfaces/fileRepository.js`
- `src/repositories/api/apiFileRepository.js`
- `src/repositories/api/apiFileRepository.test.js`
- `src/repositories/local/localFileRepository.js`
- `src/services/fileService.js`
- `src/utils/documentViewUtils.js`
- `src/main.jsx`
- `src/pages/WorkbenchPage.jsx`
- `src/components/result/ResultPanel.jsx`
- `src/hooks/useMaintenanceController.js`
- `src/pages/MaintenancePage.jsx`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/components/maintenance/PackageFileEditor.jsx`

## 21. Schema / Migration / Seed Status

Schema:

- Added `FileAccessLog`.
- Added relations from `FileAsset` and `FileVersion` to `FileAccessLog`.

Migration:

- Added independent migration `20260717190000_add_file_access_log`.
- Did not modify historical migrations.

Seed:

- Not modified.

## 22. Known Limitations

- No object storage provider is connected; local storage remains the only driver.
- No signed URLs or public share URLs are implemented.
- No HTTP range request or resumable download support.
- Access logs record the server starting a valid response, not guaranteed browser completion.
- Virus scanning remains outside this stage.
- Preview is intentionally limited to a strict allowlist.
- Package-level ACL is not implemented; this stage uses global `file-asset:read` permission.

## 23. Local Manual Verification

Recommended local steps:

1. Start PostgreSQL and confirm `DATABASE_URL` points to the dev database.
2. Apply all migrations including Stage 36, 36B, and Stage 37.
3. Run `cd backend && pnpm db:generate`.
4. Start backend with `pnpm start:dev`.
5. Start frontend in API mode.
6. Sign in/switch to a development user with `file-asset:read`.
7. Upload a small non-sensitive PDF through the Stage 36 upload flow.
8. Add the resulting FileAsset to a knowledge package.
9. Search the package from employee-side workbench.
10. Expand the package and click `预览`; confirm browser renders the PDF.
11. Click `下载`; confirm filename and file size match.
12. Query `file_access_logs` and verify `PREVIEW` / `DOWNLOAD` rows with request id.
13. Check a metadata-only FileAsset and confirm UI shows unavailable content.
14. Switch to a user without `file-asset:read` and confirm 403.
15. Temporarily move the local storage object and confirm `FILE_STORAGE_OBJECT_NOT_FOUND`, then restore it.

## 24. Stage 37 Result

Implementation, unit tests, frontend tests, and builds are complete.

Stage 37 cannot be marked as fully end-to-end verified on this machine because PostgreSQL was unreachable for e2e and migrate status. The code-level and unit-level validation passed, and e2e registered the new routes before failing at database connection.

## 25. Next Stage Suggestion

After PostgreSQL is available locally, rerun:

```bash
cd backend
pnpm prisma migrate status
pnpm test:e2e
```

Then perform the manual browser verification above. A later stage can add object storage integration, signed temporary URLs, file range downloads, and package-level file permissions.
