# Stage 38B File Upload Binding Clarification Report

## 1. Stage Goal

Stage 38B is a frontend behavior clarification pass on top of Stage 38 file version management.

The goal of this stage is to remove an incorrect UX implication in the package-file upload flow: after a real file upload completes, the new `FileAsset` should enter the file-asset selector and wait for the user to explicitly confirm binding into the current `KnowledgePackage`.

This stage does **not** introduce new backend APIs, database changes, or new file-version capabilities. It only corrects the frontend control flow and copy so the UI matches the real Stage 38 behavior.

## 2. Pre-development Inspection

Before changing code, I reviewed:

- `docs/reports/stages/stage-20-39/STAGE_38_FILE_VERSION_MANAGEMENT_REPORT.md`
- `src/hooks/useMaintenanceController.js`
- `src/components/maintenance/FileUploadModal.jsx`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/FileAssetSelectorModal.jsx`
- `src/pages/MaintenancePage.jsx`
- `backend/src/modules/file-upload/file-upload.service.ts`
- `backend/src/modules/file-version/file-version.service.ts`
- `backend/src/modules/package-file/package-file.service.ts`
- `backend/test/file-version.e2e-spec.ts`
- `backend/test/package-file.e2e-spec.ts`
- existing file-upload and package-file tests

Findings:

- Stage 38 already supported real upload sessions, file-version creation, and historical version management.
- The upload flow for a brand-new file was intended to create a `FileAsset` first and then bind it into the package through the selector flow.
- The UI copy in the upload modal still implied that the new file would be added to the current package automatically.
- The controller logic already contained a selector-based bind path, but it needed a safer handoff for the just-uploaded asset so refreshes would not lose the pending selection.
- Backend upload/version services do not implicitly create `PackageFile` rows. Binding remains an explicit package-file operation.
- The maintenance page needed to pass the Stage 38 version-management state and handlers through to `MaintenanceEditor`; otherwise version-management buttons in `PackageFileEditor` could render without the corresponding callbacks/state in the editor tree.

## 3. Architecture Decision

I kept the existing Stage 38 architecture and made the smallest possible correction:

- retain the two-step flow for brand-new uploads:
  1. upload file content to create a `FileAsset` and initial `FileVersion`
  2. explicitly bind that asset into the current package through the selector
- keep new-version uploads on the existing direct path for `targetFileAssetId`
- avoid introducing new backend endpoints or new data fields
- store the freshly uploaded asset in a pending frontend state so selector refreshes can preserve it until the user confirms binding

This avoids changing the persistence model and keeps the responsibility split intact:

- backend: upload/version lifecycle
- frontend: selection, binding confirmation, and copy accuracy

## 4. Frontend Implementation

### 4.1 `useMaintenanceController.js`

I adjusted the upload completion flow for brand-new uploads:

- after successful upload completion, the new asset is placed into `pendingFileAssetToBind`
- the file-asset selector opens for explicit confirmation
- selector reloads merge the pending asset back into the result list so the item remains available even if the list refreshes
- pending state is cleared when the selector closes, the package draft resets, or binding completes

I did **not** change the existing new-version flow:

- if `targetFileAssetId` exists, the code still treats the upload as a version upload
- the package is refreshed directly after completion
- version history is reloaded as before

### 4.2 `FileUploadModal.jsx`

I updated the modal copy so it no longer claims that a brand-new upload is automatically added to the current package.

New file upload hint now states that upload creates the `FileAsset` and initial `FileVersion`, and the user must confirm adding it in the selector.

The existing new-version hint remains unchanged.

### 4.3 `PackageFileEditor.jsx`

No structural UI change was required in the editor for this fix. The existing buttons already expose the correct API-mode entry points:

- `上传新文件`
- `添加已有文件`
- `上传新版本`
- `上传首个真实版本`

The editor already distinguishes real upload from metadata-only relation management.

### 4.4 `FileAssetSelectorModal.jsx`

I made the selector confirmation boundary explicit in the selector UI:

- the cancel action is labeled `暂不加入` instead of a generic close action
- selector metadata states that only clicking `添加到知识包` creates a `PackageFile` relation
- the pending uploaded asset notice says `文件已上传，等待加入知识包。`
- binding failures keep the pending asset visible and switch the confirm button to `重试加入知识包`
- already-linked assets remain disabled to prevent duplicate active package-file relations

### 4.5 `MaintenancePage.jsx`

I restored the Stage 38 version-management prop passthrough from `useMaintenanceController` into `MaintenanceEditor`:

- `expandedVersionFileId`
- `fileVersionError`
- `fileVersionLoadingAssetId`
- `fileVersionsByAsset`
- `handleToggleFileVersions`
- `handleDownloadFileVersion`
- `handlePreviewFileVersion`
- `handleSetCurrentFileVersion`

This is not a backend behavior change. It ensures the frontend component tree receives the version-management state and callbacks that already existed in the controller and editor components.

## 5. API Contract

No API contract changed in Stage 38B.

The following behaviors remain as implemented in Stage 38:

- file upload initiation and completion
- file-version creation for new uploads
- file-version upload for existing `FileAsset`
- file-asset selector list and bind action
- historical file-version download/preview/set-current operations

No new request/response fields were added.

## 6. Database / Schema / Migration

No database or schema changes were made in this stage.

Specifically:

- no Prisma schema update
- no new migration
- no historical migration modification
- no seed change

## 7. Security and Permission

Security boundaries were preserved:

- no new anonymous access
- no storage key, filesystem path, or internal object key exposed to the browser
- no bypass of upload or file-asset binding permissions
- no client-side fake success path for real uploads

The fix only changes the frontend handoff after a successful upload.

## 8. Error Handling

No new backend error codes were introduced.

Existing frontend-facing errors remain in use, including:

- upload initialization failure
- file content upload failure
- upload completion failure
- file-asset selector load failure
- file-asset bind failure
- historical version download/preview failure
- package-file bind conflict or validation failure surfaced as selector binding error

For the clarified flow, the main user-facing correction is that the UI now tells the truth about the required confirmation step.

## 9. Logging / Audit

No new audit table or log pipeline was added.

This stage does not change existing access logging or backend service logging behavior.

## 10. Tests Added or Modified

I updated string-based regression tests to match the corrected behavior:

### Updated tests

- `src/components/maintenance/FileUploadModal.test.js`
  - now asserts that a new upload must be confirmed in the selector before it is added to the package
- `src/components/maintenance/PackageFileEditor.test.js`
  - now asserts that API-mode upload flow is described as explicit `FileAsset` binding
- `src/hooks/useMaintenanceController.test.js`
  - now also asserts that failed binding preserves `pendingFileAssetToBind` for retry

### Added tests

- `src/hooks/useMaintenanceController.test.js`
  - checks that brand-new uploads remain pending until explicit package binding
  - checks that new-version uploads still go through the direct version-refresh flow
- `src/components/maintenance/FileAssetSelectorModal.test.js`
  - checks selector copy for explicit binding
  - checks retry copy for binding failure
  - checks duplicate relation prevention through linked asset disabling

These tests are implementation-cue/source-level tests, matching the repository’s existing lightweight frontend regression style. I initially tried a React server-render test, but the current `node --test "src/**/*.test.js"` setup does not load `.jsx` modules directly, so the test was converted to source assertions to keep the suite executable without introducing a new test runner or dependency.

## 11. Validation Results

I ran the following commands:

### Frontend tests

```bash
pnpm test
```

Result: passed

Observed output:

- 81 tests passed
- 0 failed
- the requested regression tests passed

### Frontend build

```bash
pnpm run build
```

Result: passed

Observed output:

- Vite production build completed successfully
- bundle emitted to `dist/`

### Backend Prisma format and generate

```bash
cd backend && pnpm prisma format && pnpm db:generate
```

Result: passed

Observed output:

- `prisma/schema.prisma` formatted successfully
- Prisma Client generated successfully
- Prisma emitted a deprecation warning for `package.json#prisma`; this is an existing configuration warning and was not changed in this stage

### Backend build, typecheck, lint, and unit tests

```bash
cd backend && pnpm build && pnpm typecheck && pnpm lint && pnpm test
```

Result: passed

Observed output:

- Nest build completed
- TypeScript typecheck completed
- ESLint completed
- Jest completed: 41 test suites passed, 367 tests passed, 0 failed

### Backend migration status

```bash
cd backend && pnpm prisma migrate status
```

Result: completed with unapplied migration notice

Observed output:

- connected to PostgreSQL database `manufacturing_knowledge_workbench` at `localhost:5432`
- 22 migrations found
- migration `20260717200000_file_version_management` has not yet been applied locally

This is a database state issue to resolve before browser/API-mode manual verification of Stage 38 version data. I did not apply the migration automatically because migration application changes the local database state and should be done intentionally by the user or as a separate approved step.

### Backend E2E

`pnpm test:e2e` was not run in this pass. The backend unit/integration suite and Prisma status were run, and migration status shows the Stage 38 migration is not applied locally. Full E2E should be run after applying the pending migration.

## 12. Files Added

- `docs/reports/stages/stage-20-39/STAGE_38B_FILE_UPLOAD_BINDING_CLARIFICATION_REPORT.md`
- `src/hooks/useMaintenanceController.test.js`
- `src/components/maintenance/FileAssetSelectorModal.test.js`

## 13. Files Modified

- `src/hooks/useMaintenanceController.js`
- `src/pages/MaintenancePage.jsx`
- `src/components/maintenance/FileUploadModal.jsx`
- `src/components/maintenance/FileAssetSelectorModal.jsx`
- `src/components/maintenance/FileUploadModal.test.js`
- `src/components/maintenance/PackageFileEditor.test.js`
- `src/hooks/useMaintenanceController.test.js`

## 14. Schema / Migration / Seed Status

- schema changed: no
- migration added: no
- historical migration modified: no
- seed changed: no

Database status was revalidated with `cd backend && pnpm prisma migrate status`.

Result:

- schema changed by Stage 38B: no
- migration added by Stage 38B: no
- historical migration modified by Stage 38B: no
- seed changed by Stage 38B: no
- local database has not applied existing Stage 38 migration `20260717200000_file_version_management`

No historical migration was edited in this stage.

## 15. Known Limitations

This stage intentionally keeps the Stage 38 scope intact and does not add:

- object storage integration
- signed URLs
- public sharing links
- CDN delivery
- range requests
- virus scanning
- Office inline preview
- file diffing
- file deletion or restore for historical versions
- package-level ACL

The frontend still depends on the existing API-mode upload and bind workflow for real server-backed content.

The local PostgreSQL database reported one unapplied Stage 38 migration. Browser verification against API mode should first apply `20260717200000_file_version_management` with the project’s normal migration workflow.

## 16. Local Manual Verification

Suggested browser verification steps:

1. Ensure backend `.env` points to the intended local PostgreSQL database.
2. Apply the pending Stage 38 migration if it has not already been applied:
   ```bash
   cd backend
   pnpm prisma migrate status
   pnpm prisma migrate dev
   ```
3. Start the backend API and frontend in API mode.
4. Log in using the project’s development authentication flow/user allowed by `.env.development`.
5. Open the maintenance page and choose an existing saved knowledge package.
6. Click `上传新文件`.
7. Select a local file and fill in the display fields.
8. Submit the upload.
9. Verify that the new `FileAsset` is **not** silently inserted into the package list as an already-bound relation.
10. Verify that the file-asset selector opens and the uploaded file remains selectable.
11. Confirm the selection and ensure the file appears in the package only after explicit confirmation.
12. Repeat with `上传新版本` for an existing file asset and confirm that this path still refreshes the package/version list directly.
13. Expand version history from the package-file row and verify historical version download/preview/set-current controls are visible in API mode.
14. In localStorage mode, verify that the UI still explains real upload is unavailable and does not pretend to perform server-backed upload.

## 17. Stage Result

Stage 38B is complete as a frontend clarification and regression-fix pass.

Completed outcomes:

- corrected the upload copy so it no longer implies automatic package binding
- preserved the pending uploaded asset until selector confirmation
- kept the Stage 38 new-version flow unchanged
- added regression tests for the clarified behavior
- verified the frontend test suite and production build successfully
- verified backend format/generate/build/typecheck/lint/unit tests successfully
- revalidated migration status and found the existing Stage 38 migration pending in the local database

This stage does not change backend functionality or database schema. It can be considered code-complete for the frontend clarification, but API-mode browser verification of Stage 38 behavior should apply the pending migration first.

## 18. Next Stage Suggestion

Suggested next improvements, depending on the product roadmap:

- add deeper end-to-end coverage for the explicit bind flow
- improve upload-session resilience and retry messaging
- add richer selector states for pending uploaded assets
- extend historical version management with restore or delete support
- add additional manual acceptance checks for API/localStorage mode differences
