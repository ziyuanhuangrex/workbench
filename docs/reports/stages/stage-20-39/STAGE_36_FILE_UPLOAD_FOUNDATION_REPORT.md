# Stage 36 File Upload Foundation Report

## 1. Stage Goal

Stage 36 建立文件上传基础架构和上传会话闭环：

- 初始化上传会话。
- 后端生成 `storageKey`。
- 后端接收小文件 multipart 内容。
- 本地开发存储适配器写入文件内容。
- 后端计算 SHA-256 checksum。
- 完成确认后创建 `FileAsset` 和初始 `FileVersion`。
- 上传成功后前端选中新 FileAsset，但不自动创建 PackageFile。

本阶段不是生产对象存储接入阶段。

## 2. Pre-development Inspection

已检查：

- Stage 34A / 34B / 35 的 PackageFile、FileAsset Selector、FileAsset metadata create 相关代码。
- `backend/prisma/schema.prisma` 中 `FileAsset` 与 `FileVersion` 字段。
- `backend/src/modules/file-asset/` 与 `backend/src/modules/file-version/`。
- 前端 `apiFileRepository`、`fileService`、`FileAssetCreateModal`、`FileAssetSelectorModal`、`PackageFileEditor`、`useMaintenanceController`。

结论：

- `FileAsset` 可表示逻辑文件。
- `FileVersion` 可表示真实内容版本。
- 现有模型没有上传会话生命周期，因此新增最小 `UploadSession`。

## 3. Architecture Decision

- `storageKey`：由后端 `LocalStorageAdapter` 生成。
- `checksum`：由后端读取上传内容后使用 SHA-256 计算。
- 文件内容：写入后端配置的本地上传目录。
- PostgreSQL：只保存上传会话、FileAsset、FileVersion 元数据，不保存二进制内容。
- localStorage：不保存文件内容，不伪装真实上传成功。
- PackageFile：上传成功后不自动创建，仍由用户确认后调用现有 PackageFile 创建能力。

## 4. Upload Lifecycle

生命周期：

1. `POST /api/v1/file-uploads/initiate`
   - 校验文件名、扩展名、MIME、大小。
   - 后端生成 `storageKey`。
   - 创建 `UploadSession`，状态为 `PENDING`。

2. `PUT /api/v1/file-uploads/:sessionId/content`
   - 校验 session 归属当前用户。
   - 校验 session 未过期。
   - 校验实际文件大小、扩展名、MIME。
   - 写入本地存储。
   - 后端计算 checksum。
   - session 状态更新为 `UPLOADING`。

3. `POST /api/v1/file-uploads/:sessionId/complete`
   - 校验存储对象存在。
   - 校验大小和 checksum 已完成。
   - 创建 `FileAsset`。
   - 创建初始 `FileVersion`。
   - session 状态更新为 `COMPLETED`。

失败时：

- session 标记为 `FAILED`。
- 本次上传目标文件执行精确删除补偿。
- 不返回假成功。

## 5. Data Model Changes

新增 Prisma Model：

```prisma
UploadSession
```

关键字段：

- `id`
- `uploaderId`
- `originalFilename`
- `displayName`
- `description`
- `extension`
- `mimeType`
- `expectedSize`
- `actualSize`
- `checksum`
- `status`
- `storageType`
- `storageKey`
- `fileAssetId`
- `fileVersionId`
- `expiresAt`
- `completedAt`
- `failureReason`
- `createdAt`
- `updatedAt`

没有修改 `FileAsset`、`FileVersion`、`PackageFile` 的业务字段。

## 6. Migration Details

新增 migration：

```text
backend/prisma/migrations/20260717170000_add_upload_session/migration.sql
```

SQL 概述：

- 创建 `upload_sessions` 表。
- 为 `storageKey` 创建唯一索引。
- 为 `uploaderId/status` 创建索引。
- 为 `status/expiresAt` 创建索引。
- 为 `fileAssetId` 创建索引。

未修改历史 migration。

## 7. Upload Configuration

新增后端配置：

- `FILE_STORAGE_DRIVER`
- `FILE_STORAGE_LOCAL_ROOT`
- `FILE_UPLOAD_MAX_SIZE_BYTES`
- `FILE_UPLOAD_ALLOWED_EXTENSIONS`
- `FILE_UPLOAD_ALLOWED_MIME_TYPES`
- `FILE_UPLOAD_SESSION_TTL_SECONDS`

配置统一接入：

- `backend/src/config/upload/upload.config.ts`
- `AppConfigService.upload`
- `config-validation.ts`
- `backend/.env.example`

上传目录已加入 `.gitignore`：

- `backend/var/uploads/`
- `backend/var/uploads.tmp/`

## 8. Storage Adapter Design

新增统一接口：

```text
backend/src/adapters/storage/storage-adapter.interface.ts
```

能力：

- `createUploadTarget`
- `write`
- `exists`
- `getMetadata`
- `delete`

未来可由 BOS、MinIO、S3 等实现同一接口。本阶段未接入云存储 SDK。

## 9. LocalStorageAdapter

新增：

```text
backend/src/adapters/storage/local-storage.adapter.ts
```

设计：

- 存储根目录来自配置。
- 后端生成不可预测 UUID storageKey。
- 所有文件路径必须位于配置根目录内。
- 防止绝对路径和 `../` 路径穿越。
- 使用临时文件写入后 rename。
- 删除补偿只删除本次明确的 storageKey。

## 10. Backend APIs

新增 Controller：

```text
backend/src/modules/file-upload/file-upload.controller.ts
```

新增 API：

```http
POST /api/v1/file-uploads/initiate
PUT  /api/v1/file-uploads/:sessionId/content
POST /api/v1/file-uploads/:sessionId/complete
```

全部复用：

- Authentication Guard
- Permission Guard
- `file-asset:create`
- 统一响应
- 统一异常
- ValidationPipe

## 11. FileAsset Creation Timing

`FileAsset` 在 complete 阶段创建。

initiate 阶段不会创建 `FileAsset`。

content 阶段不会创建 `FileAsset`。

原因：只有存储对象真实存在、大小和 checksum 校验完成后，才能登记为真实文件资产。

## 12. FileVersion Creation Timing

初始 `FileVersion` 在 complete 阶段创建。

规则：

- `versionNumber = 1`
- `isCurrent = true`
- `storageKey` 使用真实本地存储对象 key
- `size` 使用后端验证后的实际大小
- `checksum` 使用后端 SHA-256
- `createdBy` 使用当前认证用户 username

## 13. PackageFile Relationship

上传完成不会自动创建 `PackageFile`。

前端上传成功后：

- 打开 FileAsset 选择器。
- 将新 FileAsset 放入列表顶部。
- 自动选中新 FileAsset。
- 用户仍需点击确认后才加入当前知识包。

这保持了“上传文件”和“绑定知识包”的动作边界。

## 14. Frontend Changes

新增：

- `src/components/maintenance/FileUploadModal.jsx`
- `src/components/maintenance/FileUploadModal.test.js`

修改：

- `src/repositories/api/apiFileRepository.js`
- `src/repositories/local/localFileRepository.js`
- `src/services/apiClient.js`
- `src/services/fileService.js`
- `src/hooks/useMaintenanceController.js`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/pages/MaintenancePage.jsx`
- `src/styles.css`

前端新增流程：

- “上传新文件”按钮。
- 单文件选择。
- 显示文件名、大小、MIME。
- 初始化、上传、确认三个阶段状态。
- API 模式调用真实上传接口。
- localStorage 模式明确提示不支持真实上传。

## 15. Authentication and Permissions

权限复用：

- `file-asset:create`

三步上传接口全部受保护：

- initiate
- content
- complete

当前用户通过 `@CurrentUser()` 获取。

前端组件不手动添加 `x-dev-user`，认证 Header 仍由统一 apiClient / auth provider 处理。

## 16. Validation and Security

已实现：

- 文件名非法字符和路径穿越检查。
- 扩展名白名单。
- MIME 白名单。
- size 正整数校验。
- 空文件拒绝。
- 超大文件拒绝。
- 实际上传大小与初始化声明一致性校验。
- session 归属当前用户校验。
- session 过期校验。
- 前端不提交 storageKey。
- 前端不提交 checksum。
- 后端不返回服务器绝对路径。

限制：

- 当前阶段未实现病毒扫描。
- 当前阶段未实现内容魔数识别。
- MIME 仍依赖 multipart 元数据和扩展名双校验，不代表生产级内容安全。

## 17. Failure and Compensation Strategy

失败场景：

- 初始化失败：不创建 session。
- 内容上传失败：session 标记 `FAILED`，删除本次 storageKey 对象。
- complete 失败：session 不标记 `COMPLETED`，删除本次 storageKey 对象，并记录失败原因。
- 用户关闭前端弹窗：不调用 complete，不伪造成功。
- session 过期：标记 `FAILED`。

本阶段未实现后台定时清理任务，后续可基于 `UploadSession.status/expiresAt` 增加清理 Job。

## 18. Idempotency

complete 幂等策略：

- 如果 session 已 `COMPLETED` 且存在 `fileAssetId/fileVersionId`，返回同一完成结果。
- 不重复创建 `FileAsset`。
- 不重复创建 `FileVersion`。

当前仍需在真实数据库并发环境中进一步压测重复 complete 的极端竞态。

## 19. Tests Added

后端新增：

- `backend/src/modules/file-upload/file-upload.service.spec.ts`

覆盖：

- 后端生成 storageKey。
- 超大文件拒绝。
- 服务端写入和 checksum 计算。
- complete 创建 FileAsset / FileVersion。
- complete 不创建 PackageFile。

前端新增：

- `src/components/maintenance/FileUploadModal.test.js`
- `src/repositories/api/apiFileRepository.test.js` 增加上传三步 API 测试。

覆盖：

- initiate 请求不包含 storageKey / checksum。
- content 使用 FormData。
- complete 返回真实 FileAsset。
- 上传弹窗明确“不自动加入当前知识包”。

## 20. Validation Results

后端：

- `pnpm prisma format`：通过。
- `pnpm db:generate`：通过。
- `pnpm build`：通过。
- `pnpm typecheck`：通过。
- `pnpm lint`：通过。
- `pnpm test`：通过，36 个测试套件、321 个测试。
- `pnpm test:e2e`：失败，原因是 Codex 沙箱不允许 Supertest 监听 `0.0.0.0`，错误为 `listen EPERM: operation not permitted 0.0.0.0`。这是环境限制，不是 Stage 36 业务断言失败。

前端：

- `pnpm test`：通过，66 个测试。
- `pnpm run build`：通过。

## 21. Files Added

- `backend/prisma/migrations/20260717170000_add_upload_session/migration.sql`
- `backend/src/adapters/storage/storage-adapter.interface.ts`
- `backend/src/adapters/storage/local-storage.adapter.ts`
- `backend/src/config/upload/upload.config.ts`
- `backend/src/modules/file-upload/dto/initiate-file-upload.dto.ts`
- `backend/src/modules/file-upload/dto/upload-session-param.dto.ts`
- `backend/src/modules/file-upload/interfaces/uploaded-content-file.interface.ts`
- `backend/src/modules/file-upload/file-upload-content.interceptor.ts`
- `backend/src/modules/file-upload/file-upload.controller.ts`
- `backend/src/modules/file-upload/file-upload.module.ts`
- `backend/src/modules/file-upload/file-upload.repository.ts`
- `backend/src/modules/file-upload/file-upload.service.ts`
- `backend/src/modules/file-upload/file-upload.service.spec.ts`
- `src/components/maintenance/FileUploadModal.jsx`
- `src/components/maintenance/FileUploadModal.test.js`
- `docs/reports/stages/stage-20-39/STAGE_36_FILE_UPLOAD_FOUNDATION_REPORT.md`

## 22. Files Modified

- `.gitignore`
- `backend/.env.example`
- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`
- `backend/src/common/constants/error-codes.ts`
- `backend/src/config/app-config.service.ts`
- `backend/src/config/config-validation.ts`
- `backend/src/config/configuration.ts`
- `src/services/apiClient.js`
- `src/repositories/api/apiFileRepository.js`
- `src/repositories/api/apiFileRepository.test.js`
- `src/repositories/local/localFileRepository.js`
- `src/services/fileService.js`
- `src/hooks/useMaintenanceController.js`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/pages/MaintenancePage.jsx`
- `src/styles.css`

`prisma format` 对 `schema.prisma` 做了字段对齐格式化；结构性变化为新增 `UploadSession`。

## 23. Schema / Migration / Seed Status

- 新增 `UploadSession` Model。
- 新增独立 migration。
- 未修改历史 migration。
- 未修改 seed。
- 未重置数据库。
- 未删除现有数据。

## 24. Known Limitations

- 未接入百度 BOS。
- 未接入 MinIO。
- 未接入 S3。
- 未实现分片上传。
- 未实现断点续传。
- 未实现病毒扫描。
- 未实现内容魔数识别。
- 未实现预览或下载。
- 未实现生产级对象存储签名直传。
- e2e 在当前 Codex 沙箱中受 `listen EPERM` 阻塞。

当前不应声称达到生产级文件安全标准。

## 25. Manual Verification Steps

建议在允许后端监听端口的本地环境执行：

1. `cd backend`
2. `pnpm db:migrate`
3. `pnpm start:dev`
4. 前端切换 API 模式。
5. 使用具备 `file-asset:create` 和 `package-file:create` 权限的开发用户。
6. 打开资料维护页。
7. 进入某个已保存知识包的“包内文件”。
8. 点击“上传新文件”。
9. 选择一个白名单类型的小文件。
10. 点击开始上传。
11. 确认上传完成后 FileAsset 选择器打开，并选中新文件。
12. 点击确认添加后，验证 PackageFile 关系创建。

也可用 API 手工验证：

```bash
curl -X POST http://localhost:3000/api/v1/file-uploads/initiate
curl -X PUT http://localhost:3000/api/v1/file-uploads/{sessionId}/content -F "file=@demo.pdf"
curl -X POST http://localhost:3000/api/v1/file-uploads/{sessionId}/complete
```

## 26. Stage 36 Result

Stage 36 文件上传基础架构与上传会话已完成代码实现。

完成：

- 上传初始化 API。
- 后端控制的小文件上传 API。
- 上传完成确认 API。
- `UploadSession` 生命周期。
- 后端生成 storageKey。
- 后端计算 checksum。
- 文件内容写入本地开发存储。
- FileAsset / FileVersion 在 complete 阶段创建。
- 上传成功不自动创建 PackageFile。
- 前端上传入口和三段式调用。
- localStorage 模式明确不支持真实上传。
- 前端测试与构建通过。
- 后端构建、类型检查、Lint、单元测试通过。

未完成：

- 当前沙箱 e2e 无法完成，原因是 `listen EPERM`。
- 未接入正式对象存储。
- 未达到生产级文件安全标准。

## 27. Next Stage Suggestion

下一阶段建议：

- 增加真实对象存储适配器设计阶段，例如百度 BOS / MinIO。
- 增加 UploadSession 过期清理任务。
- 增加 FileVersion 后续版本上传能力。
- 增加上传完成后的审计日志。
- 增加生产级 MIME 魔数检测和病毒扫描接入点。
