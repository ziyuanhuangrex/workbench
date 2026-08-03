# Stage 35 FileAsset Create Report

## 1. Stage Goal

Stage 35 的目标是在现有资料维护页中补齐 FileAsset 元数据创建能力：

- 在包内文件管理流程中提供“新建文件资产”入口。
- 允许维护人员填写 FileAsset 基础元数据。
- API 模式下调用真实 `POST /api/v1/file-assets`。
- 创建成功后刷新 FileAsset 选择器数据，并允许继续选择该 FileAsset。
- 不自动创建 PackageFile 关系，仍由用户确认“加入知识包”。

本阶段不是文件上传阶段，不处理真实文件内容。

## 2. Pre-development Inspection

本阶段编码前检查了现有实现：

- `backend/prisma/schema.prisma` 已存在 `FileAsset` 模型。
- `backend/src/modules/file-asset/` 已存在 Controller、Service、Repository、DTO 与测试。
- 后端已存在 `POST /api/v1/file-assets`。
- 后端创建接口已使用 `file-asset:create` 权限保护。
- 前端已存在 `apiFileRepository`、`fileService`、`FileAssetSelectorModal`、`useMaintenanceController`、统一 `apiClient` 和 API / localStorage 双模式。
- Stage 34B 已经提供 FileAsset 搜索、分页、选择和防重复关联能力。

结论：后端 FileAsset 创建能力已存在，本阶段优先复用，不重复创建接口。

## 3. Existing Capability Reused

复用的现有能力：

- 后端 `FileAssetController.create()`。
- 后端 `CreateFileAssetDto` 字段校验。
- 后端 `FileAssetService.create()` 的 `storageKey` 唯一性校验。
- 后端 `FileAssetRepository.create()` 的 Prisma 写入。
- 统一认证、权限、响应、异常、ValidationPipe、RequestId。
- 前端统一 `apiClient`。
- 前端 `fileService` 和 `apiFileRepository` 分层。
- Stage 34B 的 FileAsset Selector 搜索、分页和单选交互。

## 4. Backend Changes

本阶段未修改后端业务代码。

原因：

- 后端 FileAsset 创建 API 已存在。
- 已有 DTO、Service、Repository 和权限保护满足本阶段元数据创建需求。
- 不需要新增 Prisma Model、Migration 或 Seed。

现有后端接口：

```http
POST /api/v1/file-assets
```

## 5. Frontend Changes

本阶段前端补齐了 FileAsset 创建闭环：

- `apiFileRepository` 增加 `createFileAsset(payload)`。
- API Repository 通过统一 `apiClient.post('/file-assets', body)` 请求后端。
- 新增 `FileAssetCreateModal` 独立表单组件。
- `FileAssetSelectorModal` 增加“新建文件资产”入口。
- `PackageFileEditor` 接入创建弹窗。
- `useMaintenanceController` 管理创建弹窗状态、表单草稿、提交状态、错误状态和创建后选择器刷新。
- `MaintenanceEditor` 与 `MaintenancePage` 传递创建相关状态和回调。
- CSS 补充创建弹窗和嵌套遮罩样式。

## 6. FileAsset Fields Used

前端创建表单使用现有后端 DTO 支持的字段：

- `name`
- `originalFilename`
- `extension`
- `mimeType`
- `size`
- `owner`
- `description`
- `status`
- `isEnabled`

由前端 Repository 按现有 DTO 生成或规范化的字段：

- `storageType`：默认 `METADATA_ONLY`
- `storageKey`：生成 `metadata-only/...` 形式的元数据占位键
- `checksum`：当前为空

没有新增数据库字段。

## 7. User Flow

API 模式下的用户流程：

1. 进入资料维护页。
2. 打开某个已保存知识包。
3. 进入“包内文件”。
4. 点击“添加已有文件”。
5. 在 FileAsset 选择器中点击“新建文件资产”。
6. 填写 FileAsset 元数据。
7. 提交创建。
8. 前端调用真实 FileAsset 创建 API。
9. 创建成功后关闭创建弹窗。
10. 清空选择器搜索条件并刷新列表。
11. 新 FileAsset 自动成为当前选中项。
12. 用户仍需点击确认，才会创建 PackageFile 关系。

## 8. Validation Rules

前端体验层校验：

- 文件显示名称不能为空。
- 原始文件名不能为空。
- 扩展名不能为空。
- 扩展名只允许字母、数字、下划线和短横线。
- 文件大小必须是合法非负整数。
- 负责人不能为空。
- 提交期间禁用重复提交。

后端仍是最终校验来源，前端不会吞掉后端字段错误。

## 9. Authentication and Permissions

本阶段未新增认证或权限机制。

使用现有机制：

- API 请求统一通过 `apiClient`。
- 开发身份 Header 由统一认证 Header Provider 注入。
- 组件不直接拼接 `x-dev-user`。
- 后端使用现有 `file-asset:create` 权限保护。
- 前端隐藏或展示入口不能替代后端权限校验。

## 10. State Management

创建状态集中在 `useMaintenanceController`：

- `fileAssetCreateOpen`
- `fileAssetCreateDraft`
- `fileAssetCreateLoading`
- `fileAssetCreateError`

创建成功后：

- 关闭创建弹窗。
- 重置创建草稿。
- 清空 FileAsset 选择器搜索条件。
- 将选择器分页重置为第一页。
- 将新 FileAsset 插入当前选择器结果顶部。
- 设置新 FileAsset 为当前选中项。
- 不刷新浏览器页面。
- 不清空当前知识包和包内文件状态。

## 11. Error Handling

错误处理规则：

- 前端校验失败时保留用户输入并显示错误。
- API 请求失败时保留用户输入并显示后端错误。
- 不伪造成功数据。
- 不自动创建 PackageFile。
- 不吞掉 API 异常。
- loading 状态防止重复提交。

## 12. Tests Added

新增和补充的前端测试：

- `src/components/maintenance/FileAssetCreateModal.test.js`
  - 校验创建弹窗暴露元数据字段。
  - 校验 loading 提交防重复逻辑存在。
  - 校验文案明确“不上传二进制文件、不自动加入知识包”。
- `src/repositories/api/apiFileRepository.test.js`
  - 校验 `createFileAsset` 使用统一 `apiClient`。
  - 校验请求 URL 为 `/file-assets`。
  - 校验请求体映射正确。
  - 校验 API 错误会向上抛出，不产生假成功。

后端创建 API 已有 FileAsset 模块测试覆盖，本阶段未删除、跳过或弱化后端测试。

## 13. Validation Results

前端：

- `pnpm test`：通过，64 个测试全部通过。
- `pnpm run build`：通过。

后端：

- `pnpm db:generate`：通过，Prisma Client v6.19.3 已生成。
- `pnpm build`：通过。
- `pnpm typecheck`：通过。
- `pnpm lint`：通过。
- `pnpm test`：通过，35 个测试套件、317 个测试全部通过。
- `pnpm test:e2e`：未通过，失败原因是 Codex 沙箱环境无法监听 `0.0.0.0`，具体错误为 `listen EPERM: operation not permitted 0.0.0.0`。该错误出现在 Supertest 启动 HTTP server 阶段，不是 Stage 35 FileAsset 创建代码的业务断言失败。

## 14. Schema / Migration / Seed Status

本阶段数据库状态：

- 未修改 Prisma schema。
- 未创建 migration。
- 未修改 seed。
- 未修改历史 migration。
- 未删除或重建数据库。
- 未新增 FileVersion。
- 未新增 PackageFile 字段。

`backend/prisma/schema.prisma`、`backend/prisma/migrations`、`backend/prisma/seed.ts` 无 Stage 35 diff。

## 15. Files Added

新增文件：

- `src/components/maintenance/FileAssetCreateModal.jsx`
- `src/components/maintenance/FileAssetCreateModal.test.js`
- `STAGE_35_FILE_ASSET_CREATE_REPORT.md`

## 16. Files Modified

修改文件：

- `src/repositories/api/apiFileRepository.js`
- `src/repositories/api/apiFileRepository.test.js`
- `src/components/maintenance/FileAssetSelectorModal.jsx`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/hooks/useMaintenanceController.js`
- `src/pages/MaintenancePage.jsx`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/styles.css`

说明：当前工作树中还包含 Stage 34A / Stage 34B 的既有变更，本阶段在其基础上增量接入 FileAsset 创建闭环，未回滚或覆盖既有修改。

## 17. Known Limitations

本阶段明确限制：

- 没有创建真实文件内容。
- 没有实现 multipart 上传。
- 没有接入对象存储。
- 没有创建 FileVersion。
- 没有预览或下载能力。
- 没有 FileAsset 编辑。
- 没有 FileAsset 删除。
- 创建 FileAsset 后不会自动创建 PackageFile。
- 目前 `storageType` / `storageKey` 是元数据登记模式下的合法占位值，用于满足现有后端 DTO，不代表真实对象存储位置。
- e2e 在当前 Codex 沙箱中被 `listen EPERM` 阻塞，需要在允许监听本地端口的环境中复验。

## 18. Manual Verification Steps

建议人工验证：

1. 切换到 API 数据源。
2. 使用有 `file-asset:create` 和 `package-file:create` 权限的开发身份。
3. 打开资料维护页。
4. 进入已保存知识包详情。
5. 进入“包内文件”。
6. 点击“添加已有文件”。
7. 点击“新建文件资产”。
8. 填写文件显示名称、原始文件名、扩展名、文件大小、负责人和说明。
9. 点击创建。
10. 确认创建弹窗关闭，选择器中出现新文件资产并自动选中。
11. 点击确认添加。
12. 确认 PackageFile 关系创建成功，包内文件列表刷新。
13. 使用无权限身份验证创建失败并显示后端错误。

## 19. Stage 35 Result

Stage 35 FileAsset 元数据创建与维护页接入已完成代码实现。

完成项：

- 维护页存在“新建文件资产”入口。
- 用户可以填写并提交 FileAsset 基础元数据。
- 前端调用真实 FileAsset 创建接口。
- 后端复用现有 FileAsset 创建能力。
- 创建成功后 FileAsset 选择器刷新并选中新文件。
- 创建 FileAsset 后不会自动加入知识包。
- 创建失败不会出现假成功状态。
- Stage 34B 的选择已有文件流程保持兼容。
- 前端测试和构建通过。
- 后端构建、类型检查、Lint 和单元测试通过。

未满足项：

- 当前 Codex 沙箱中后端 e2e 因 `listen EPERM` 无法完成，不是业务代码失败。

因此，本阶段代码层验收通过；完整 e2e 需在允许监听本地端口的环境中补跑。

## 20. Next Stage Suggestion

下一阶段建议进入真实文件上传前的后端上传会话设计，重点包括：

- 上传初始化 API。
- 上传限制配置。
- 对象存储适配接口。
- FileVersion 创建时机。
- 上传完成确认。
- 上传失败补偿。
- PackageFile 与新上传 FileAsset 的自动关联策略。

不要在下一阶段直接把文件内容写入数据库或 localStorage。
