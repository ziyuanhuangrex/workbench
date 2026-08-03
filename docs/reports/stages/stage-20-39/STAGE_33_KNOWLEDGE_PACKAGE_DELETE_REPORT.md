# Stage 33 Knowledge Package Delete API Integration Report

## 1. Stage Goal

Stage 33 connects the maintenance page delete flow to the real backend KnowledgePackage Delete API.

The delete operation is a soft delete.

## 2. Execution Scope

Implemented:

- confirmed existing backend `DELETE /api/v1/knowledge-packages/:id?version=<number>`
- confirmed backend soft delete and optimistic lock behavior
- added frontend API repository delete method
- added frontend service delete path for API mode
- passed package version from maintenance list delete action
- improved delete confirmation with package name and delete impact
- kept localStorage delete compatibility
- added frontend repository/service/UI tests
- added backend service/e2e assertions for delete conflict and repeated delete behavior

Not implemented:

- restore
- recycle bin
- batch delete
- PackageFile management
- FileAsset delete
- FileVersion delete
- upload/download/preview
- object storage
- Favorite or RecentUsage frontend integration
- audit/download logs

## 3. Backend Inspection

Inspected:

```text
backend/src/modules/knowledge-package/knowledge-package.controller.ts
backend/src/modules/knowledge-package/knowledge-package.service.ts
backend/src/modules/knowledge-package/knowledge-package.repository.ts
backend/src/modules/knowledge-package/dto/delete-knowledge-package-query.dto.ts
backend/prisma/schema.prisma
backend/src/modules/search
```

Findings:

- Delete API already exists.
- REST method is `DELETE`.
- Endpoint is `/api/v1/knowledge-packages/:id?version=<number>`.
- Permission is `knowledge-package:delete`.
- Query DTO requires integer `version >= 1`.
- Service checks active package first.
- Repository uses `updateMany` with `id + version + deletedAt = null`.
- Repository sets `deletedAt` and increments `version`.
- Search filters `deletedAt = null`.
- Detail filters `deletedAt = null`.

## 4. PackageFile Relation Handling

Current schema:

- KnowledgePackage has `deletedAt`.
- PackageFile has `deletedAt`.
- FileAsset has `deletedAt`.
- FileVersion has `deletedAt`.
- PackageFile references KnowledgePackage and FileAsset with `onDelete: Restrict`.

Final Stage 33 behavior:

- only KnowledgePackage is soft deleted
- PackageFile records are not cascaded
- FileAsset records are not deleted
- FileVersion records are not deleted
- real file content is not touched

Reason:

- PackageFile relations may be needed for future restore or audit.
- File assets may be shared.
- Deleted KnowledgePackage is excluded from normal Search and Detail reads.

## 5. Frontend Repository

Modified:

```text
src/repositories/api/apiKnowledgePackageRepository.js
```

Added:

- `delete(id, payload)`
- `deleteKnowledgePackage(id, payload, client)`
- version validation
- `DELETE /knowledge-packages/:id?version=<number>` mapping

## 6. Frontend Service

Modified:

```text
src/services/knowledgePackageService.js
src/services/documentService.js
```

Changes:

- delete accepts `{ version }`
- API errors are converted into stable `{ success: false, error, code }`
- localStorage mode remains compatible

## 7. Maintenance Page Integration

Modified:

```text
src/components/maintenance/MaintenanceList.jsx
src/hooks/useMaintenanceController.js
```

Changes:

- list delete action now passes the full package item
- delete handler reads `id`, `name`, and `version`
- confirmation displays package name, soft-delete impact, and version
- successful delete removes the package from the current list without reloading the page
- failure shows the existing confirmation-dialog message path

## 8. Tests

Frontend tests:

```text
src/repositories/api/apiKnowledgePackageRepository.test.js
src/services/knowledgePackageService.test.js
src/components/maintenance/MaintenanceList.test.js
```

Covered:

- API repository calls DELETE with version query
- delete without version is rejected before API call
- Service passes version in localStorage mode
- Service maps API VERSION_CONFLICT into form-friendly failure
- Maintenance list passes full package item into delete handler

Backend tests:

```text
backend/src/modules/knowledge-package/knowledge-package.service.spec.ts
backend/test/knowledge-package.e2e-spec.ts
```

Covered:

- soft delete calls repository with version
- stale version returns VERSION_CONFLICT
- already deleted package returns NOT_FOUND
- e2e test design covers stale delete, successful delete, hidden detail, and repeated delete

## 9. Runtime Checks

Frontend:

```text
pnpm test
```

Result:

```text
passed: 54 tests
```

```text
pnpm run build
```

Result:

```text
passed
```

Backend:

```text
cd backend
pnpm db:generate
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

Result:

```text
db:generate passed
build passed
typecheck passed
lint passed
unit tests passed: 35 suites, 317 tests
```

Backend e2e:

```text
cd backend
pnpm test:e2e
```

Result:

```text
failed because the sandbox cannot listen on 0.0.0.0
```

Observed error:

```text
listen EPERM: operation not permitted 0.0.0.0
```

## 10. Forbidden Changes Check

Prisma Schema:

```text
not modified
```

Migration:

```text
not created or modified
```

Seed:

```text
not modified
```

Search API public contract:

```text
not modified
```

Detail API public contract:

```text
not modified
```

Delete type:

```text
soft delete only
```

Physical delete:

```text
not used for KnowledgePackage, PackageFile, FileAsset, or FileVersion
```

## 11. Created Files

```text
docs/backend/KNOWLEDGE_PACKAGE_DELETE_SPEC.md
docs/reports/stages/stage-20-39/STAGE_33_KNOWLEDGE_PACKAGE_DELETE_REPORT.md
src/components/maintenance/MaintenanceList.test.js
```

## 12. Modified Files

```text
backend/src/modules/knowledge-package/knowledge-package.service.spec.ts
backend/test/knowledge-package.e2e-spec.ts
src/components/maintenance/MaintenanceList.jsx
src/hooks/useMaintenanceController.js
src/repositories/api/apiKnowledgePackageRepository.js
src/repositories/api/apiKnowledgePackageRepository.test.js
src/services/documentService.js
src/services/knowledgePackageService.js
src/services/knowledgePackageService.test.js
```

The working tree also contains Stage 31 and Stage 32 files from the immediately previous create/update integration work.

## 13. Browser And PostgreSQL Integration

Full browser integration and real PostgreSQL delete verification were not completed in this sandbox because backend e2e/server listening is blocked by `listen EPERM`.

Required local verification:

- delete a package from maintenance page
- confirm `deletedAt` is set
- confirm `version + 1`
- confirm package disappears from Search
- confirm Detail returns NOT_FOUND
- confirm stale version returns VERSION_CONFLICT
- confirm repeated delete returns NOT_FOUND

## 14. Stage 33 Acceptance

Stage 33 code-level implementation is complete and checks pass.

Stage 33 cannot be marked fully accepted until browser and real PostgreSQL verification complete in an environment that can run the backend server.

Status:

```text
代码完成，待本机可监听/可联调环境复验
```
