# Stage 14 Search Module Report

## Stage Goal

Stage 14 implements the unified knowledge package search module.

The search module returns `KnowledgePackage` results with related dimension summaries and package-file summaries.

This stage does not implement Elasticsearch, OpenSearch, Redis Search, vector search, RAG, AI ranking, permission filtering, file upload, file download, file preview, object storage, or new database models.

## Search API

Added:

```text
GET /api/v1/search/knowledge-packages
```

## DTO

Added:

- `SearchKnowledgePackagesQueryDto`

Supported query parameters:

- `page`
- `pageSize`
- `keyword`
- `businessSceneId`
- `businessStageId`
- `productId`
- `materialTypeId`
- `packageStatus`
- `packageIsEnabled`
- `fileStatus`
- `fileIsEnabled`
- `hasFiles`
- `sortBy`
- `sortOrder`

## Keyword Search

Keyword search uses OR semantics across:

- KnowledgePackage `code`
- KnowledgePackage `name`
- KnowledgePackage `description`
- KnowledgePackage `owner`
- PackageFile `displayName`
- PackageFile `note`
- FileAsset `name`
- FileAsset `originalFilename`
- FileAsset `description`
- Current FileVersion `originalFilename`
- Current FileVersion `changeLog`

Blank keywords are ignored by the service.

## Dimension Filters

The following filters use AND semantics when combined:

- `businessSceneId`
- `businessStageId`
- `productId`
- `materialTypeId`
- `packageStatus`
- `packageIsEnabled`
- `fileStatus`
- `fileIsEnabled`
- `hasFiles`

All filters are optional.

## hasFiles

`hasFiles=true` returns knowledge packages that have at least one active package-file relation and active FileAsset.

`hasFiles=false` returns knowledge packages without active package-file relations to active FileAsset records.

## Sorting

Sort whitelist:

- `code`
- `name`
- `status`
- `sortOrder`
- `createdAt`
- `updatedAt`

Default:

```text
sortBy=updatedAt
sortOrder=desc
```

## Response

Each result includes:

- KnowledgePackage base fields
- BusinessScene summary
- BusinessStage summary
- Product summary
- MaterialType summary
- File summaries
- `fileCount`

File summaries include:

- PackageFile metadata
- FileAsset metadata
- Current FileVersion summary when available

## BigInt Handling

Current FileVersion `size` is converted to string before response mapping.

This prevents JSON serialization errors and preserves large file-size precision.

## Soft Delete

Search excludes:

- Soft-deleted KnowledgePackage
- Soft-deleted PackageFile
- Soft-deleted FileAsset
- Soft-deleted FileVersion

## Repository

Added:

- `SearchRepository`

Repository responsibilities:

- Count matching KnowledgePackage records
- Fetch paginated KnowledgePackage records
- Use Prisma `select` to retrieve summaries and current file version details

Repository contains no business logic and no response wrapping.

## Service

Added:

- `SearchService`

Service responsibilities:

- Build Prisma `where` conditions
- Combine optional filters
- Apply keyword OR search
- Apply dimension AND filters
- Map Prisma records to API response
- Convert BigInt size values to string
- Log search summary without raw keyword text

## Controller

Added:

- `SearchController`

Controller responsibilities:

- Bind `GET /search/knowledge-packages`
- Validate query DTO through global `ValidationPipe`
- Delegate to `SearchService`

## Module

Added:

- `SearchModule`

Modified:

- `AppModule` imports `SearchModule`

## N+1 Avoidance

The module avoids N+1 queries by retrieving package summaries, package-file summaries, FileAsset summaries, and current FileVersion summaries through one Prisma paginated query with `select`.

## Logger

Reused `BackendLoggerService`.

The search log records:

- whether a keyword is present
- number of active filters
- page
- pageSize
- returned count
- total count

The raw keyword text is not logged.

## Validation

Reused global `ValidationPipe`.

Invalid UUID, boolean, enum, and sort values are rejected by DTO validation.

## Exception Handling

Reused global exception and response infrastructure.

Empty search results return a normal paginated response and do not throw.

## Created Files

- `backend/src/modules/search/dto/search-knowledge-packages-query.dto.ts`
- `backend/src/modules/search/search.repository.ts`
- `backend/src/modules/search/search.service.ts`
- `backend/src/modules/search/search.controller.ts`
- `backend/src/modules/search/search.module.ts`
- `backend/src/modules/search/search.service.spec.ts`
- `backend/test/search.e2e-spec.ts`
- `docs/backend/SEARCH_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_14_SEARCH_REPORT.md`

## Modified Files

- `backend/src/app.module.ts`

## New Dependencies

None.

## Prisma Model Changes

None.

## Migration

No migration was added in Stage 14.

## db:generate Result

Passed.

```text
pnpm db:generate
Generated Prisma Client (v6.19.3)
```

## build Result

Passed.

```text
pnpm build
$ nest build
```

## typecheck Result

Passed.

```text
pnpm typecheck
$ tsc --noEmit -p tsconfig.json
```

## lint Result

Passed.

```text
pnpm lint
$ eslint "src/**/*.ts" "test/**/*.ts"
```

## Unit Test Result

Passed.

```text
pnpm test
Test Suites: 18 passed, 18 total
Tests:       125 passed, 125 total
```

## E2E Result

Not passed in the Codex sandbox due environment listen restriction.

Observed:

```text
listen EPERM: operation not permitted 0.0.0.0
TypeError: Cannot read properties of null (reading 'port')
```

The new Search route was mapped before the sandbox listen failure:

```text
Mapped {/api/v1/search/knowledge-packages, GET} route
```

The e2e test file was kept and not skipped.

## Frontend Build

Passed.

```text
pnpm run build
vite build completed
```

## Whether Frontend Was Modified

No.

## Whether Business Models Were Modified

No.

## Whether Search Engine Was Added

No.

## Whether Permission Filtering Was Added

No.

## Whether File Upload Download Preview Was Added

No.

## Whether Real Secrets Exist

No.

## Current Blocker

Only the Codex sandbox e2e listen restriction remains.

## Next Stage Recommendation

The next stage can add permission-aware retrieval, search adapter abstraction, or continue toward a dedicated read-model optimization stage after explicit approval.
