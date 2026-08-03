# Stage 31 Knowledge Package Create Integration Report

## 1. Stage Goal

Stage 31 connects the maintenance page "create knowledge package" flow to the real backend Create API while preserving the localStorage demo mode.

The implementation is limited to KnowledgePackage Create.

## 2. Execution Scope

Implemented:

- confirmed existing backend `POST /api/v1/knowledge-packages`
- added frontend API repository create method
- added frontend service create path for API mode
- added maintenance API dictionary loading for create form options
- added Code field to maintenance create form
- added create-form validation for required business fields
- refreshed maintenance list after successful create
- kept localStorage mode behavior
- added frontend repository/service tests
- added Stage 31 documentation

Not implemented:

- update integration
- delete integration
- package file management integration
- upload/download/preview
- object storage
- search API changes
- detail API changes
- schema or migration changes
- seed changes

## 3. Backend Create API

The backend already had the Create API implemented in the KnowledgePackage module:

- Controller: `backend/src/modules/knowledge-package/knowledge-package.controller.ts`
- DTO: `backend/src/modules/knowledge-package/dto/create-knowledge-package.dto.ts`
- Service: `backend/src/modules/knowledge-package/knowledge-package.service.ts`
- Repository: `backend/src/modules/knowledge-package/knowledge-package.repository.ts`

Endpoint:

```text
POST /api/v1/knowledge-packages
```

Permission:

```text
knowledge-package:create
```

The service is responsible for:

- code uniqueness check
- relation existence validation
- default values
- creation
- logger usage

## 4. Frontend Repository

Modified:

```text
src/repositories/api/apiKnowledgePackageRepository.js
```

Added:

- `create(payload)`
- `createKnowledgePackage(payload, client)`
- frontend-to-backend create payload mapping
- backend-created package mapping back to current frontend model

## 5. Frontend Service

Modified:

```text
src/services/knowledgePackageService.js
```

Changes:

- added config-aware create behavior
- API mode delegates creation to API repository
- localStorage mode keeps duplicate-name guard and local repository behavior
- validation for code, name, and product remains at service boundary

## 6. Maintenance Page Integration

Modified:

```text
src/hooks/useMaintenanceController.js
src/components/maintenance/MaintenanceEditor.jsx
src/utils/maintenanceFormUtils.js
src/main.jsx
```

Changes:

- added `code` field to new-package form
- required workflow stage, workflow output, product, and owner before create
- API-mode create inserts the returned package into the current list and returns to list view
- API-mode dictionary loading reads scenes, stages, products, material types, and existing packages
- localStorage demo mode remains available

## 7. Permission

Backend Create API uses the existing Permission Guard and the existing permission code:

```text
knowledge-package:create
```

No new authentication, permission, seed, or guard logic was added in Stage 31.

## 8. Tests

Added / modified frontend tests:

```text
src/repositories/api/apiKnowledgePackageRepository.test.js
src/services/knowledgePackageService.test.js
```

Covered:

- API repository posts create payload through unified `apiClient`
- missing code is rejected
- localStorage create remains compatible
- API mode skips local duplicate check and delegates to API repository
- service validation rejects missing code, name, or product

## 9. Runtime Checks

Frontend:

```text
pnpm test
```

Result:

```text
42 tests passed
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
unit tests passed: 35 suites, 315 tests
```

Backend e2e:

```text
cd backend
pnpm test:e2e
```

Result:

```text
failed because Prisma could not reach PostgreSQL at localhost:5432
```

Observed error:

```text
PrismaClientInitializationError: Can't reach database server at `localhost:5432`
```

## 10. Browser And PostgreSQL Integration

Full browser integration and real PostgreSQL insert were not completed in this environment because PostgreSQL was not reachable at `localhost:5432` during e2e execution.

Therefore this report does not claim full Stage 31 acceptance.

## 11. Forbidden Changes Check

Stage 31 did not modify:

- Prisma Schema
- migrations
- seed data
- Search API
- Detail API
- Favorite
- RecentUsage
- PackageFile
- FileAsset
- FileVersion
- upload/download/preview logic
- object storage logic

## 12. Created Files

```text
docs/backend/KNOWLEDGE_PACKAGE_CREATE_SPEC.md
docs/reports/stages/stage-20-39/STAGE_31_KNOWLEDGE_PACKAGE_CREATE_REPORT.md
src/services/maintenanceApiService.js
src/services/knowledgePackageService.test.js
```

## 13. Modified Files

```text
src/components/maintenance/MaintenanceEditor.jsx
src/hooks/useMaintenanceController.js
src/main.jsx
src/repositories/api/apiKnowledgePackageRepository.js
src/repositories/api/apiKnowledgePackageRepository.test.js
src/services/knowledgePackageService.js
src/utils/maintenanceFormUtils.js
```

## 14. Stage 31 Acceptance

Stage 31 is partially implemented and code-level checks pass.

Stage 31 cannot be marked fully accepted until:

- PostgreSQL is reachable locally
- `pnpm test:e2e` passes or fails only for a documented external environment reason
- real `POST /api/v1/knowledge-packages` creates a database record
- maintenance-page browser flow confirms create and refresh

## 15. Next Stage Recommendation

After PostgreSQL is available, rerun:

```text
cd backend
pnpm test:e2e
```

Then start backend and frontend, create a package from the maintenance page, and confirm it appears through the Search API.
