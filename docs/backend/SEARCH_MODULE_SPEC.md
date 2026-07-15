# Search Module Spec

## Module Scope

`Search` provides a unified read API for knowledge package retrieval.

This module searches existing `KnowledgePackage`, `PackageFile`, `FileAsset`, and current `FileVersion` data. It does not create a Prisma model and does not create a database migration.

This stage does not implement:

- Elasticsearch, OpenSearch, Redis Search, vector search, RAG, or AI ranking
- File upload
- File download
- File preview
- Object storage
- Permission filtering
- Favorite
- RecentUsage
- OperationLog
- DownloadLog

## Main Search Object

The search result is centered on `KnowledgePackage`.

Each result includes:

- Knowledge package fields
- BusinessScene summary
- BusinessStage summary
- Product summary
- MaterialType summary
- Active package file relations
- FileAsset summaries
- Current FileVersion summary when available

## API

Base path:

```text
/api/v1/search
```

Endpoint:

```text
GET /api/v1/search/knowledge-packages
```

## Query Parameters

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

Every filter is optional.

If no filter is provided, the API returns paginated active search results based on soft-delete rules.

## Filter Rule

Dimension filters use AND semantics.

Example:

```text
businessSceneId + productId + materialTypeId
```

means the knowledge package must match all selected dimensions.

## Keyword Rule

`keyword` uses OR semantics across multiple text fields.

Matched fields include:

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

## File Filter Rule

File-related filters are applied through active package-file relations.

Supported file filters:

- `fileStatus`
- `fileIsEnabled`
- `hasFiles`

`hasFiles=true` returns packages that have at least one active package-file relation with an active FileAsset.

`hasFiles=false` returns packages that have no active package-file relation with an active FileAsset.

## Soft Delete Rule

Default search excludes:

- Soft-deleted KnowledgePackage
- Soft-deleted PackageFile
- Soft-deleted FileAsset
- Soft-deleted FileVersion

This module does not expose deleted records.

## Current Version Rule

For each FileAsset, the response includes at most one current FileVersion:

```text
FileVersion.deletedAt IS NULL
AND FileVersion.isCurrent = true
```

If no current version exists, `currentVersion` is `null`.

## BigInt Rule

FileVersion `size` is returned as a string.

Reason:

- Prisma maps large integer values to JavaScript `bigint`.
- JSON cannot serialize `bigint` directly.
- Returning string preserves precision and avoids runtime serialization errors.

## Response Shape

Each result item includes:

- `id`
- `code`
- `name`
- `description`
- `owner`
- `status`
- `sortOrder`
- `isEnabled`
- `createdAt`
- `updatedAt`
- `version`
- `businessScene`
- `businessStage`
- `product`
- `materialType`
- `files`
- `fileCount`

File entries include:

- `packageFileId`
- `displayName`
- `sortOrder`
- `isRequired`
- `note`
- `fileAsset`
- `currentVersion`

The response intentionally excludes storage locator fields such as `storageKey` and `storageType`.

## Sorting

Sorting is limited to a whitelist:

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

## Empty Page Rule

If no results match, the API returns a normal paginated response with:

- `items: []`
- `total: 0`

It does not throw an exception.

## N+1 Avoidance

The repository retrieves package summaries, relation summaries, FileAsset summaries, and current FileVersion summaries through Prisma `select` in one paginated query.

The service does not issue one query per package or one query per file.

## Responsibilities

Controller:

- Route binding
- DTO binding

Service:

- Build search conditions
- Combine optional filters
- Apply keyword OR search
- Apply dimension AND filters
- Map Prisma records to API response objects
- Convert BigInt values
- Log search summary without raw keyword text

Repository:

- Prisma count query
- Prisma paginated search query
- Prisma field selection

## PostgreSQL and Prisma

This module uses PostgreSQL and Prisma relational queries.

Reasons:

- Current data is relational.
- Dimensions and package-file relations are already represented by Prisma models.
- Full-text or vector infrastructure is intentionally deferred.

## Future Adapter Boundary

Future stages may introduce a search adapter behind the service boundary.

Potential future implementations:

- PostgreSQL full-text search
- Elasticsearch
- OpenSearch
- Vector retrieval
- Permission-aware search
- AI recommendation and reranking

The current controller contract can remain stable while the repository implementation evolves.
