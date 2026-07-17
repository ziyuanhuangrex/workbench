# Stage 34B FileAsset Selector Integration Spec

## Scope

Stage 34B completes the frontend user loop for adding existing file assets to a knowledge package.

It does not implement upload, download, preview, object storage, FileAsset write APIs, FileVersion write APIs, or schema changes.

## Existing Backend Capability

The existing backend `FileAssetController` already exposes:

- `GET /api/v1/file-assets`
- Permission: `file-asset:read`
- Query support: `page`, `pageSize`, `keyword`, `status`, `isEnabled`, `sortBy`, `sortOrder`

The existing `PackageFileController` already exposes:

- `POST /api/v1/package-files`
- `GET /api/v1/package-files`
- `PUT /api/v1/package-files/:id`
- `PATCH /api/v1/package-files/:id/sort-order`
- `DELETE /api/v1/package-files/:id?version=...`

Stage 34B reuses these APIs.

## Frontend Flow

In API data source mode:

1. The administrator opens a saved knowledge package.
2. The administrator opens the `包内文件` tab.
3. The administrator clicks `添加已有文件`.
4. The FileAsset selector modal queries `GET /file-assets`.
5. The administrator can search by keyword and page through records.
6. Already linked FileAsset records are disabled.
7. The administrator selects one FileAsset.
8. Confirming creates a PackageFile relation through `POST /package-files`.
9. The knowledge package detail is refreshed.
10. The newly linked file appears in the current package file list.

In localStorage mode, the previous local metadata-only file flow remains unchanged.

## Data Boundaries

The selector only reads existing FileAsset metadata and creates PackageFile relations.

It does not:

- Upload local files.
- Create FileAsset records.
- Create FileVersion records.
- Store browser File objects.
- Store blob URLs.
- Modify object storage.

## Duplicate Prevention

The current package document list is converted into a `fileAssetId` set. Any FileAsset already linked to the current package is shown as disabled in the selector and cannot be selected.

Backend uniqueness constraints remain the final authority if a concurrent duplicate relation is attempted.

## API Repository

`apiFileRepository.listFiles()` calls:

```text
GET /file-assets?page=...&pageSize=...&keyword=...&status=ACTIVE&isEnabled=true&sortBy=updatedAt&sortOrder=desc
```

The response is normalized into frontend-friendly file asset records.

## UI Components

`FileAssetSelectorModal` is a maintenance-page modal using the existing enterprise workbench style. It supports:

- Keyword search.
- Pagination.
- Single selection.
- Loading state.
- Error state.
- Empty state.
- Disabled state for already linked files.

## Permissions

The selector requires the active development user to have:

- `file-asset:read`
- `package-file:create`

The frontend does not manually set auth headers. It continues to use the existing `apiClient` and development identity provider.

## Future Work

Future stages may add:

- FileAsset creation from upload initialization.
- FileVersion creation.
- Object storage upload credentials.
- Preview and download URLs.
- Richer file asset filtering.
