# Stage 32 Knowledge Package Update Integration Report

## 1. Stage Goal

Stage 32 connects the maintenance page edit flow to the real backend KnowledgePackage Update API while preserving localStorage demo mode.

The implementation is limited to KnowledgePackage Update.

## 2. Development Boundary

Implemented:

- confirmed existing backend `PUT /api/v1/knowledge-packages/:id`
- added frontend API repository update method
- added frontend service update path for API mode
- added detail loading before editing in API mode
- preserved and submitted `version` for optimistic locking
- mapped API version-conflict errors to form-friendly failures
- kept localStorage edit behavior
- added frontend tests for repository, service, and detail mapping

Not implemented:

- delete integration
- package-file management integration
- file upload, download, preview
- object storage
- Search API changes
- Detail API contract changes
- Prisma schema or migration changes
- seed changes

## 3. Backend Inspection

Existing backend files inspected:

```text
backend/src/modules/knowledge-package/knowledge-package.controller.ts
backend/src/modules/knowledge-package/knowledge-package.service.ts
backend/src/modules/knowledge-package/knowledge-package.repository.ts
backend/src/modules/knowledge-package/dto/update-knowledge-package.dto.ts
backend/prisma/schema.prisma
```

Findings:

- `PUT /api/v1/knowledge-packages/:id` already exists.
- Update permission is `knowledge-package:update`.
- Update DTO requires `version`.
- Existing backend rule allows updating `code`.
- Service checks code uniqueness when `code` changes.
- Service validates related BusinessScene, BusinessStage, Product, and MaterialType records.
- Repository updates with `id + version + deletedAt = null`.
- Version conflict returns `VERSION_CONFLICT`.

No backend code changes were required for Stage 32.

## 4. Frontend Repository

Modified:

```text
src/repositories/api/apiKnowledgePackageRepository.js
```

Added:

- `update(id, payload)`
- `updateKnowledgePackage(id, payload, client)`
- update payload mapping
- version validation before calling API
- backend response mapping back to the current frontend package model

API request:

```text
PUT /knowledge-packages/:id
```

## 5. Frontend Service

Modified:

```text
src/services/knowledgePackageService.js
```

Changes:

- API mode now delegates update to API repository.
- localStorage mode keeps the existing duplicate-name guard and local repository update behavior.
- API request errors are converted into stable `{ success: false, error, code }` responses.
- `VERSION_CONFLICT` can now be shown by the existing maintenance page failure path.

## 6. Maintenance Page Integration

Modified:

```text
src/hooks/useMaintenanceController.js
src/utils/maintenanceFormUtils.js
src/mappers/knowledgePackageDetailMapper.js
```

Changes:

- edit form keeps `version`.
- API mode loads package detail before opening edit form.
- API detail MaterialType is mapped to maintenance workflow output key `businessStageId:materialTypeId`.
- status from API enum is normalized to the lowercase UI values.
- update confirmation text now describes knowledge package save and optimistic-lock conflict behavior.
- successful update refreshes the current package in the maintenance list and form state.

## 7. Tests

Modified:

```text
src/repositories/api/apiKnowledgePackageRepository.test.js
src/services/knowledgePackageService.test.js
src/services/knowledgePackageDetailService.test.js
```

Covered:

- repository sends `PUT /knowledge-packages/:id`
- repository sends `version`
- repository rejects update without version
- service delegates API-mode update without local duplicate check
- service keeps localStorage update compatibility
- service maps API version conflict to form-friendly failure
- detail mapper builds workflow output id from stage + material type

## 8. Runtime Checks

Frontend tests:

```text
pnpm test
```

Result:

```text
48 tests passed
```

Frontend build:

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

## 9. Browser And PostgreSQL Integration

Full browser integration and real PostgreSQL update were not completed in this environment because PostgreSQL was not reachable at `localhost:5432` during e2e execution.

Therefore this report does not claim full Stage 32 acceptance.

## 10. Forbidden Changes Check

Stage 32 did not modify:

- Prisma Schema
- migrations
- seed data
- Search API
- KnowledgePackage Detail API contract
- Favorite
- RecentUsage
- PackageFile
- FileAsset
- FileVersion
- upload/download/preview logic
- object storage logic

## 11. Created Files

```text
docs/backend/KNOWLEDGE_PACKAGE_UPDATE_SPEC.md
docs/reports/stages/stage-20-39/STAGE_32_KNOWLEDGE_PACKAGE_UPDATE_REPORT.md
```

## 12. Modified Files

```text
src/hooks/useMaintenanceController.js
src/mappers/knowledgePackageDetailMapper.js
src/repositories/api/apiKnowledgePackageRepository.js
src/repositories/api/apiKnowledgePackageRepository.test.js
src/services/knowledgePackageDetailService.test.js
src/services/knowledgePackageService.js
```

The working tree also contains Stage 31 files from the immediately previous create-integration work.

## 13. Stage 32 Acceptance

Stage 32 is partially implemented and code-level checks pass.

Stage 32 cannot be marked fully accepted until:

- PostgreSQL is reachable locally
- backend e2e can run against the database
- real `PUT /api/v1/knowledge-packages/:id` updates a database record
- maintenance-page browser flow confirms edit, version submission, list refresh, and conflict handling

## 14. Next Stage Recommendation

After PostgreSQL is available, run:

```text
cd backend
pnpm test:e2e
```

Then start backend and frontend, edit a knowledge package from the maintenance page, and verify:

- `version` increments
- stale `version` returns `VERSION_CONFLICT`
- Search API reflects the updated package

## 15. Stage 32 code 不可修改修正与重新验收结果

### 15.1 原规则偏差

上一版 Stage 32 复用了后端既有 Update DTO，导致 `KnowledgePackage.code` 在更新接口中仍可传入，并由 Service 执行更新阶段的 code 唯一性校验。

这与最终规则“code 创建后不可修改”不一致。

### 15.2 最终 code 不可修改规则

最终规则：

- Create API 继续要求并允许 `code`。
- Update API 不接收 `code`。
- 请求体包含 `code` 时，由全局 ValidationPipe 返回 `VALIDATION_ERROR`。
- Service update 不处理 code 变化。
- Repository update data 不包含 code。
- 前端 update payload 不包含 code。
- 前端编辑表单展示 code，但保存后只读。
- localStorage 更新路径同样剔除 code，避免 API/local 语义不一致。

### 15.3 Update DTO 字段

Update DTO 当前允许字段：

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

Update DTO 不允许：

- `code`
- `id`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `files`
- `PackageFile`
- `FileAsset`
- `FileVersion`

### 15.4 前端只读 code

资料维护编辑表单中，`Code` 输入框在已有知识包编辑状态下使用：

```text
readOnly={isPackageSaved}
```

新增知识包时仍可填写并提交 code。

### 15.5 update payload

前端 update payload 会剔除：

- `code`
- `documents`
- `files`

Create payload 不受影响，仍包含 `code`。

### 15.6 version 规则

Update 继续提交 `version`。

后端继续使用：

```text
id + version + deletedAt = null
```

更新成功后 `version + 1`。

旧 version 继续返回：

```text
VERSION_CONFLICT
```

### 15.7 修改文件

```text
backend/src/modules/knowledge-package/dto/update-knowledge-package.dto.ts
backend/src/modules/knowledge-package/knowledge-package.service.ts
backend/src/modules/knowledge-package/knowledge-package.service.spec.ts
backend/test/knowledge-package.e2e-spec.ts
src/components/maintenance/MaintenanceEditor.jsx
src/components/maintenance/MaintenanceEditor.test.js
src/hooks/useMaintenanceController.js
src/repositories/api/apiKnowledgePackageRepository.js
src/repositories/api/apiKnowledgePackageRepository.test.js
src/services/knowledgePackageService.js
src/services/knowledgePackageService.test.js
src/utils/maintenanceFormUtils.js
docs/backend/KNOWLEDGE_PACKAGE_UPDATE_SPEC.md
docs/reports/stages/stage-20-39/STAGE_32_KNOWLEDGE_PACKAGE_UPDATE_REPORT.md
```

### 15.8 运行结果

Frontend:

```text
pnpm test
```

Result:

```text
passed: 49 tests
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
unit tests passed: 35 suites, 316 tests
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

### 15.9 本机真实联调结果

Normal update:

```text
not completed in this sandbox because e2e/server listening is blocked by listen EPERM
```

Code rejection:

```text
covered by DTO unit validation and KnowledgePackage e2e test design;
runtime e2e execution is blocked by listen EPERM
```

Version conflict:

```text
existing unit tests continue to cover VERSION_CONFLICT;
runtime e2e execution is blocked by listen EPERM
```

Browser verification:

```text
not completed in this sandbox because backend e2e/server listening is blocked by listen EPERM
```

### 15.10 Forbidden Changes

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

Delete integration:

```text
not implemented
```

PackageFile / Upload / Download / Preview:

```text
not implemented
```

### 15.11 Stage 32 Final Status

Stage 32 code immutable rule is implemented and code-level checks pass.

Stage 32 cannot be marked fully accepted in this sandbox because the required real e2e/browser verification is blocked by `listen EPERM`.

Status:

```text
代码完成，待本机可监听/可联调环境复验
```
