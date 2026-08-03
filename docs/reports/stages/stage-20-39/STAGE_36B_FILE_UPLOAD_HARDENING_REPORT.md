# Stage 36B File Upload Hardening Report

## 1. Stage Goal

Stage 36B 对 Stage 36 的文件上传基础设施做补充验收与安全加固，重点包括：

- 上传状态机规则。
- complete 幂等性。
- 并发 complete 防重复。
- 数据库事务边界。
- 文件补偿删除安全。
- 过期上传会话清理。
- LocalStorageAdapter 路径边界测试。
- 前后端上传失败状态测试。

本阶段没有接入百度 BOS、MinIO、S3、病毒扫描、预览、下载、分片上传或自动创建 PackageFile。

## 2. Stage 36 Gap Inspection

检查 Stage 36 真实代码后确认：

- `UploadSession.status` 是字符串，Stage 36 未集中声明状态转换规则。
- content 成功后使用 `UPLOADING` 表示“内容已写入并等待 complete”，需配合 `actualSize`、`checksum` 和对象存在性判断内容完整性。
- Stage 36 complete 已使用 Prisma transaction 创建 `FileAsset`、`FileVersion` 并更新 `UploadSession`。
- Stage 36 complete 重复调用可以读取已完成结果，但并发 complete 仍可能在应用层 if 判断后重复进入创建路径。
- Stage 36 没有过期 session 批量清理能力。
- Stage 36 `LocalStorageAdapter.delete()` 需要限制为只删除普通文件并补充 symlink / Windows / URL 编码路径测试。

## 3. Upload State Machine

状态规则：

- `PENDING -> UPLOADING`
- `UPLOADING -> COMPLETING`
- `COMPLETING -> COMPLETED`
- `PENDING -> FAILED`
- `UPLOADING -> FAILED`
- `PENDING -> EXPIRED`
- `UPLOADING -> EXPIRED`
- `FAILED -> EXPIRED`

禁止：

- `FAILED -> COMPLETED`
- `EXPIRED -> COMPLETED`
- `COMPLETED -> UPLOADING`
- `COMPLETED -> FAILED`
- `COMPLETED -> EXPIRED`

说明：

- `COMPLETING` 是 Stage 36B 新增的内部抢占态，用于防止并发 complete 重复创建业务记录。
- 对外正常完成后仍返回 `COMPLETED`。
- `UPLOADING` 在当前实现中代表“文件内容已由后端写入并计算 checksum，等待完成确认”。

## 4. Complete Idempotency

complete 规则：

- 第一次成功创建一个 `FileAsset` 和一个初始 `FileVersion`。
- session 更新为 `COMPLETED`，记录 `fileAssetId` 和 `fileVersionId`。
- 再次 complete 时，如果 session 已 `COMPLETED` 且已有 ids，直接返回原 `FileAsset` 和 `FileVersion`。
- 不重复创建业务记录。

相关实现：

- `backend/src/modules/file-upload/file-upload.repository.ts`
- `backend/src/modules/file-upload/file-upload.service.ts`

## 5. Concurrent Complete Protection

并发保护依赖：

1. 数据库条件更新：
   - `status = UPLOADING`
   - `fileAssetId IS NULL`
   - `fileVersionId IS NULL`
   - 原子更新为 `COMPLETING`

2. 数据库最终约束：
   - 新增 partial unique index：
     - `upload_sessions_completed_fileAssetId_unique_idx`
     - `upload_sessions_completed_fileVersionId_unique_idx`

新增 migration：

```text
backend/prisma/migrations/20260717180000_harden_upload_session_idempotency/migration.sql
```

该 migration 不修改历史 migration，不清空数据，不删除表或列。

## 6. Transaction Boundary

complete 的事务中包含：

1. 读取 `UploadSession`。
2. 条件更新抢占 `UPLOADING -> COMPLETING`。
3. 创建 `FileAsset`。
4. 创建初始 `FileVersion`。
5. 更新 `UploadSession -> COMPLETED`，写入 `completedAt/fileAssetId/fileVersionId`。

任一数据库步骤失败时，Prisma transaction 回滚。

事务失败不会返回成功。

## 7. File Compensation

补偿删除规则：

- 只删除当前 session 的明确 `storageKey`。
- 不删除目录。
- 不递归删除。
- 不使用通配或宽泛匹配。
- `COMPLETED` session 不执行失败清理。
- 并发 complete 抢占失败不会删除文件。

补偿删除失败：

- 不吞掉错误。
- Service 会记录结构化日志。
- 当前用户不会看到服务器绝对路径。

## 8. Expired Session Cleanup

新增可测试方法：

```ts
cleanupExpiredSessions(now, limit)
```

行为：

- 查询 `expiresAt <= now` 且未完成的 session。
- 使用 limit 限制批量处理数量。
- 不处理 `COMPLETED` session。
- 如果对象存在，精确删除该 session 的 storageKey。
- 对象不存在也可幂等完成。
- 删除成功后标记 `EXPIRED`。
- 单条失败不会中断整批。
- 返回统计：
  - `scanned`
  - `expired`
  - `deleted`
  - `failed`

本阶段未新增公开清理 API，也未接入定时任务。

## 9. LocalStorageAdapter Security

加固点：

- 拒绝绝对路径。
- 拒绝 `..`。
- 拒绝反斜杠路径。
- 拒绝 Windows 盘符路径。
- 拒绝 URL 编码后的路径穿越。
- 解析后的路径必须位于 storage root 内。
- 写入前校验父目录 realpath 在 root 内。
- `delete` 只删除普通文件。
- `delete` 不删除目录。
- `delete` 不跟随 symlink。
- `exists` 和 `getMetadata` 使用相同边界检查。
- 不向 Controller 返回本机绝对路径。

测试文件：

```text
backend/src/adapters/storage/local-storage.adapter.spec.ts
```

## 10. Upload Validation

后端覆盖：

- 文件名为空或非法。
- 文件名包含路径分隔符。
- 禁止扩展名。
- 禁止 MIME。
- size 为 0。
- size 超过限制。
- multipart 缺少 file 字段。
- 实际文件为空。
- 实际大小与 expectedSize 不一致。
- 实际 MIME 与 session 不一致。
- 实际扩展名与 session 不一致。
- session 不存在。
- session 属于其他用户。
- session 已过期。
- session 为 `FAILED` 或 `EXPIRED` 时不能 complete。
- checksum 必须由后端计算。

前端覆盖：

- initiate 不提交 `storageKey`。
- initiate 不提交 `checksum`。
- initiate 不提交 `uploaderId`。
- content 使用 FormData。
- multipart 不手动设置错误 boundary。
- localStorage 模式不伪装真实上传成功。

## 11. Authentication and Authorization

上传三步接口继续复用：

- Authentication Guard
- Permission Guard
- `file-asset:create`

当前用户由 `@CurrentUser()` 获取。

前端不手动拼接 `x-dev-user`，仍由统一 apiClient/auth provider 注入。

## 12. Migration Inspection

Stage 36 migration：

```text
backend/prisma/migrations/20260717170000_add_upload_session/migration.sql
```

检查结果：

- 表名 `upload_sessions` 与 Prisma `@@map("upload_sessions")` 一致。
- 字段类型与 schema 一致。
- `storageKey` 有唯一索引。
- `uploaderId/status` 有索引。
- `status/expiresAt` 有索引。
- 不包含 `DROP TABLE`。
- 不包含数据清空。
- 不修改 FileAsset、FileVersion、PackageFile。

Stage 36B 新增修复 migration：

```text
backend/prisma/migrations/20260717180000_harden_upload_session_idempotency/migration.sql
```

用途：

- 为 completed session 的 `fileAssetId` 和 `fileVersionId` 加 partial unique index。
- 配合条件更新，强化并发 complete 防重复。

## 13. Backend Tests Added

新增 / 扩展：

- `backend/src/modules/file-upload/file-upload.service.spec.ts`
- `backend/src/adapters/storage/local-storage.adapter.spec.ts`

覆盖：

- 合法初始化。
- storageKey 后端生成。
- uploaderId 来自认证用户。
- 超大文件拒绝。
- 空文件拒绝。
- 禁止扩展名 / MIME 拒绝。
- 他人 session 拒绝。
- 过期 session 拒绝并标记 EXPIRED。
- FAILED / EXPIRED session 不能 complete。
- checksum 后端计算。
- 重复 complete 返回原结果。
- complete 抢占失败不删除文件。
- cleanupExpiredSessions 批处理和幂等。
- LocalStorageAdapter 路径穿越、绝对路径、Windows 路径、symlink、目录删除防护。

## 14. Frontend Tests Added

新增 / 扩展：

- `src/services/apiClient.test.js`
- `src/repositories/api/apiFileRepository.test.js`
- `src/repositories/local/localFileRepository.test.js`
- `src/components/maintenance/FileUploadModal.test.js`

覆盖：

- FormData 不强制设置 Content-Type boundary。
- initiate 不发送 storageKey/checksum/uploaderId。
- content 使用 FormData。
- complete 返回 FileAsset。
- localStorage 模式不伪装上传成功。
- 上传弹窗明确不会自动创建 PackageFile。

## 15. Validation Results

后端：

- `pnpm prisma format`：通过。
- `pnpm db:generate`：通过。
- `pnpm build`：通过。
- `pnpm typecheck`：通过。
- `pnpm lint`：通过。
- `pnpm test`：通过，37 个测试套件、334 个测试。
- `pnpm test:e2e`：失败，当前环境无法连接 PostgreSQL：`Can't reach database server at localhost:5432`。未运行到业务断言。
- `pnpm prisma migrate status`：未完成，当前环境 PostgreSQL 不可达，schema engine 报错。

前端：

- `pnpm test`：通过，68 个测试。
- `pnpm run build`：通过。

## 16. Files Added

- `backend/prisma/migrations/20260717180000_harden_upload_session_idempotency/migration.sql`
- `backend/src/adapters/storage/local-storage.adapter.spec.ts`
- `src/repositories/local/localFileRepository.test.js`
- `docs/reports/stages/stage-20-39/STAGE_36B_FILE_UPLOAD_HARDENING_REPORT.md`

## 17. Files Modified

- `backend/src/adapters/storage/local-storage.adapter.ts`
- `backend/src/modules/file-upload/file-upload.repository.ts`
- `backend/src/modules/file-upload/file-upload.service.ts`
- `backend/src/modules/file-upload/file-upload.service.spec.ts`
- `src/services/apiClient.test.js`
- `src/repositories/api/apiFileRepository.test.js`

同时保留 Stage 36 已新增/修改文件。

## 18. Schema / Migration / Seed Status

- 未修改 seed。
- 未修改历史 migration。
- 未重置数据库。
- 未删除数据。
- 新增 Stage 36B 修复 migration。
- Prisma schema 未新增字段；本阶段通过 SQL partial unique index 加固幂等。

## 19. Known Limitations

- 未接入正式对象存储。
- 未实现病毒扫描。
- 未实现文件魔数识别。
- 未实现后台定时清理 Job。
- 未实现分片上传或断点续传。
- 当前 e2e 需要本机 PostgreSQL 可连接后再补跑。

## 20. Local Manual Verification

本机验收建议：

1. 确认 PostgreSQL：

```bash
pg_isready -h localhost -p 5432
```

2. 应用 migration：

```bash
cd backend
pnpm db:migrate
pnpm prisma migrate status
```

3. 启动后端：

```bash
pnpm start:dev
```

4. 启动前端：

```bash
pnpm run dev
```

5. 前端 API 模式：

```text
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=/api/v1
VITE_DEV_USERNAME=dev-system-admin
```

6. 测试用户权限：

- 需要 `file-asset:create`
- 后续加入知识包需要 `package-file:create`

7. 推荐测试文件：

- `pdf`
- 小于 `FILE_UPLOAD_MAX_SIZE_BYTES`
- MIME 为 `application/pdf`

8. 检查上传目录：

```bash
find backend/var/uploads -type f -maxdepth 6
```

9. 检查数据库：

```sql
SELECT id, status, "fileAssetId", "fileVersionId", "completedAt" FROM upload_sessions ORDER BY "createdAt" DESC LIMIT 5;
SELECT id, name, "storageKey", checksum FROM file_assets ORDER BY "createdAt" DESC LIMIT 5;
SELECT id, "fileAssetId", "versionNumber", "isCurrent" FROM file_versions ORDER BY "createdAt" DESC LIMIT 5;
```

## 21. Complete Curl Verification

示例不包含真实密码。

1. 初始化：

```bash
curl -s -X POST "http://localhost:3000/api/v1/file-uploads/initiate" \
  -H "Content-Type: application/json" \
  -H "x-dev-user: dev-system-admin" \
  -d '{
    "originalFilename": "demo.pdf",
    "mimeType": "application/pdf",
    "size": 12345,
    "extension": "pdf",
    "displayName": "demo",
    "description": "curl upload test"
  }'
```

从响应中读取：

```text
data.uploadSessionId
```

2. 上传内容：

```bash
curl -s -X PUT "http://localhost:3000/api/v1/file-uploads/${SESSION_ID}/content" \
  -H "x-dev-user: dev-system-admin" \
  -F "file=@./demo.pdf;type=application/pdf"
```

3. 完成确认：

```bash
curl -s -X POST "http://localhost:3000/api/v1/file-uploads/${SESSION_ID}/complete" \
  -H "x-dev-user: dev-system-admin"
```

4. 重复 complete：

```bash
curl -s -X POST "http://localhost:3000/api/v1/file-uploads/${SESSION_ID}/complete" \
  -H "x-dev-user: dev-system-admin"
```

预期：

- 第二次返回同一个 `fileAsset.id` 和 `fileVersion.id`。
- 不新增第二份 FileAsset/FileVersion。
- 不自动创建 PackageFile。

## 22. Stage 36B Result

Stage 36B 代码实现完成。

满足：

- UploadSession 状态转换规则明确。
- complete 重复请求不重复创建数据。
- complete 并发通过数据库条件更新和 partial unique index 加固。
- FileAsset、FileVersion、UploadSession 完成更新处于同一事务。
- 数据库失败不返回假成功。
- 文件补偿只删除明确 storageKey。
- 增加过期会话清理能力。
- COMPLETED 文件不会被清理。
- LocalStorageAdapter 路径边界有测试。
- 越权、过期、上传限制、失败阶段均有测试覆盖。
- 未接正式云存储。
- 未自动创建 PackageFile。
- 前端测试和构建通过。
- 后端构建、类型检查、Lint 和单元测试通过。

未完成：

- e2e 因当前 PostgreSQL 不可达未执行到业务断言。

## 23. Next Stage Suggestion

下一阶段建议：

- 在可连接 PostgreSQL 的本机环境补跑 e2e。
- 增加 UploadSession 清理 Job 或管理命令。
- 增加 FileVersion 后续版本上传。
- 设计生产对象存储适配器，例如百度 BOS / MinIO。
- 增加文件内容魔数识别和病毒扫描接入点。
