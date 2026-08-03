# Stage 61B：文件资产安全删除与同名上传冲突处理报告

## 结论

**PASS**

实现、自动化回归、真实 API 与 `http://localhost:5173/` 浏览器验收均已完成。未关联资产软删除、已关联资产 409 保护、同名冲突、暂时跳过、原 FileAsset 下新增版本、重复 complete 幂等及数据前后计数均通过；未出现非预期 500，Console error 为空。

## Stage 61A 验收记录

用户已明确反馈 Stage 61A 人工验收通过。Stage 61A 报告和报告索引已更新为 PASS。未补写未采集的 HTTP 状态、数据库数量或浏览器日志。

## 问题与目标

本阶段处理两个问题：已有 FileAsset 无安全清理入口；相同当前文件名、扩展名和 MIME 的上传会静默创建重复 FileAsset。

目标是提供受权限保护、有关联保护和审计记录的软删除，并在上传会话创建前返回明确冲突，由用户选择暂时跳过或在既有 FileAsset 下创建新 FileVersion。

## 删除语义与关联保护

- 复用现有 `FileAsset.deletedAt`，未新增 migration。
- `DELETE /api/v1/file-assets/:id?version=<version>` 继续使用现有删除权限守卫。
- 删除前检查未软删除的 PackageFile；存在关联时返回 409 / `FILE_ASSET_IN_USE`。
- 最终软删除更新同时要求不存在有效 PackageFile，提交失败后重新检查关联，以识别确认后发生的关系创建竞争。
- 软删除不删除 FileVersion、物理文件、PackageFile 或操作日志。
- 正常列表、详情、预览、下载和版本入口均通过 `deletedAt: null` 的有效 FileAsset 约束拒绝已删除资产。
- 审计 action 为 `file-asset:soft-delete`。

## 二次确认交互

“添加已有文件”列表每个资产均有独立删除按钮。删除按钮阻止事件冒泡，不会选择文件。确认框展示实际文件名、类型、大小、版本和已知关联状态；确认删除使用危险操作样式。取消不发送删除请求。删除成功后刷新本地列表并清除同一资产的选择状态。

当前知识包已关联资产会直接提示无法删除。其他知识包的关联由后端最终检查并返回明确 409，不依赖前端状态。

## 同名同类型规则

权威比较字段来自当前有效 FileVersion：

- `originalFilename`：去首尾空格、NFKC Unicode 规范化、大小写不敏感。
- `extension`：去首尾空格、去前导点并小写化。
- `mimeType`：去首尾空格后按配置允许的规范 MIME 比较。

仅当规范化完整文件名、扩展名和 MIME 同时匹配时判定冲突。FileAsset.name、PackageFile.displayName、历史版本文件名和内容 checksum 不参与判定。

冲突候选只来自 ACTIVE、启用、未软删除 FileAsset 的当前有效 FileVersion；候选中的关联数量只统计未软删除 PackageFile。

## 冲突 API 契约

`POST /api/v1/file-uploads/initiate` 在未指定 `targetFileAssetId` 时执行权威冲突检查。冲突返回 409 / `FILE_ASSET_NAME_CONFLICT`，安全 details 包含本次文件身份和候选的 FileAsset ID、当前文件名、类型、大小、更新时间、版本数、有效关联数。响应不包含 storageKey、绝对路径、checksum、数据库信息或敏感请求头。

前端保留 API error details，打开“发现同名同类型文件”弹窗。单候选自动成为显式选择；多候选不默认选择，必须由用户选择后才能替换。

## 替换与跳过

替换继续使用现有 `targetFileAssetId` 上传会话：

- 不创建第二个 FileAsset。
- 在事务中按最大版本号加一创建 FileVersion，并切换 current version。
- 旧 FileVersion 保留。
- FileAsset ID、name、originalFilename、extension、mimeType、storageKey 和 checksum 的历史身份字段不被新版本覆盖。
- 既有 PackageFile 继续指向原 FileAsset，不自动创建重复关系。
- 审计 action 为 `file-version:replace`。
- complete 重复提交复用已完成结果；上传会话 claim 防止重复完成。

暂时跳过在上传会话创建前结束前端流程，因此不创建 FileAsset、FileVersion、PackageFile 或正式存储对象。complete 时再次检查冲突；若冲突在 initiate 后出现，则事务失败并由现有补偿路径清理本次存储对象。

## 权限与审计

- FileAsset 删除使用 `FILE_ASSET.DELETE`。
- 替换复用现有文件上传权限和认证用户边界。
- 审计只记录 actor、资源 ID、版本号、结果和 requestId 等安全信息。
- 不记录文件正文、token、密码、完整路径、DATABASE_URL 或 Authorization。

## 修改文件

后端主要文件：

- `backend/src/modules/file-asset/file-asset.controller.ts`
- `backend/src/modules/file-asset/file-asset.repository.ts`
- `backend/src/modules/file-asset/file-asset.service.ts`
- `backend/src/modules/file-upload/file-upload.repository.ts`
- `backend/src/modules/file-upload/file-upload.service.ts`
- `backend/src/modules/file-upload/dto/initiate-file-upload.dto.ts`
- `backend/src/common/constants/error-codes.ts`
- `backend/src/modules/operation-audit/operation-audit.constants.ts`
- 对应 unit/E2E 测试

前端主要文件：

- `src/components/maintenance/FileAssetSelectorModal.jsx`
- `src/components/maintenance/FileUploadConflictModal.jsx`
- `src/components/maintenance/FileUploadModal.jsx`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/hooks/useMaintenanceController.js`
- `src/repositories/api/apiFileRepository.js`
- `src/services/apiClient.js`
- `src/services/fileService.js`
- `src/styles.css`
- 对应前端测试

## Migration 情况

无 migration。现有 schema 已有可靠的 `FileAsset.deletedAt` 软删除字段，本阶段没有执行 Prisma reset、db push、seed 或 SQL 写入。

## 自动化测试

已通过：

- 前端完整测试：157/157 PASS。
- 前端 build：PASS。
- 后端完整 unit：45 suites / 411 tests PASS（新增定向测试后相关套件 30/30 PASS）。
- 后端 typecheck：PASS。
- 后端 build：PASS。
- 后端 lint：PASS。
- 后端全量 E2E：23/23 suites、91/91 tests PASS。
- FileAsset 与 health 定向 E2E：2 suites、10/10 tests PASS。
- `git diff --check`：PASS。

全量 E2E 首次暴露两个测试替身缺口：FileAsset repository fixture 缺少 `countActivePackageFiles`，health fixture 缺少 `checkHealth`。两者均补齐为与生产接口一致的隔离测试实现，重跑后全绿。

实际执行且退出码为 0 的主要命令：`pnpm test`、`pnpm build`、`pnpm exec jest --config jest.config.cjs --runInBand`、`pnpm typecheck`、`pnpm build`、`pnpm lint`、`pnpm exec jest --config test/jest-e2e.config.cjs --runInBand`、`git diff --check`。一次 `pnpm test -- --runInBand` 因参数被 Jest 解析为文件名而退出 1，随后使用项目 Jest 配置直接执行，411 个单元测试全部通过。

## 真实 API 与浏览器验收

地址：`http://localhost:5173/`，API 数据源，开发系统管理员身份。

已完成验证：

- 打开真实知识包 `STAGE60-ACCEPTANCE-20260728T091840Z`。
- 包内文件卡片仍同时显示检索标题、当前实际文件、格式、大小和状态，Stage 60F 身份语义未回退。
- 打开“添加已有文件”弹窗，右上角为“暂不加入 / 添加到知识包”。
- 未选择 FileAsset 时“添加到知识包”禁用。
- 正常列表显示 8 个 FileAsset，每项均有独立删除入口。
- 页面未出现“新建文件资产”，Stage 61A 布局未回退。
- `STAGE61B-DELETE-UNLINKED.docx` 通过正式上传 API 创建；取消删除后仍存在，确认删除后从正常列表消失。真实软删除 FileAsset ID 为 `98f39fa9-e080-4c2d-876a-e9e1270326e2`。
- `STAGE61B-CONFLICT.docx` 首次上传返回 201，FileAsset ID 为 `47b026b0-79d9-49d1-86f6-ef505189a022`，v1 FileVersion ID 为 `b809375e-b375-498b-bbb2-fcdd55839e9c`。
- 同名同类型再次 initiate 返回 409 / `FILE_ASSET_NAME_CONFLICT`，候选数 1，没有创建第二个 FileAsset。
- 冲突弹窗正确展示文件名、MIME、大小、版本数与关联数；“暂时跳过”关闭两层弹窗。跳过后仍为 1 个 FileAsset、2 个 FileVersion。
- 正式 API 替换创建 v2，FileAsset ID 不变；重复 complete 返回同一 v2 FileVersion，版本数未重复增加。
- 将本阶段测试资产关联测试知识包后，删除返回 409 / `FILE_ASSET_IN_USE`，`linkedPackageCount=1`，关系未被级联删除。
- 浏览器点击“替换现有文件”创建 v3 并显示“新版本已上传并设为当前版本”；页面同时显示 v1/v2/v3，v3 为当前版本。
- 最终仅有 1 个同名 ACTIVE FileAsset、3 个 FileVersion、1 条指向该 FileAsset 的 PackageFile；没有重复关系。
- 浏览器 Console error 列表为空，相关 API 无非预期 400/500。

真实浏览器首次还暴露并修复了三处调用/交互缺口：默认 API repository 的删除方法仍指向占位实现；上传提交按钮把点击事件误传为 `targetFileAssetIdOverride`；冲突弹窗层级低于上传弹窗。修复后重新完成上述验收。

## 数据前后对比

本轮只记录通过正式 API/页面获得的 Stage 61B 专用数据：未关联删除测试资产已软删除；冲突测试资产保持 1 个 FileAsset，版本由 v1 增加到 v3，PackageFile 为 1 条。未删除物理文件、FileVersion 历史或操作日志。测试知识包关系与冲突测试资产按要求保留，未清理现有用户数据。

## 未修改事项

- 未修改 FileAsset/FileVersion/PackageFile 数据模型语义。
- 未修改 Stage 60F 的当前 FileVersion 文件身份和搜索字段语义。
- 未回退 Stage 61A 顶部操作布局、上传后自动选择和显式绑定流程。
- 未物理删除文件、历史版本或业务关系。
- 未连接 Ubuntu，未执行 release/rollback，未开始 Stage 59I 或 Office 预览。
- 未执行 Git commit/push。

## 已知风险

两个完全并发的相同新文件 initiate 可能同时通过预检查；complete 会再次检查并拒绝后来完成者，同时补偿本次存储对象。当前未新增数据库规范化身份唯一索引，依赖 complete 事务边界作为最终一致性门禁。

## 下一步建议

Stage 61B 已完成，可在独立指令下规划下一阶段。继续暂停 Stage 59I、Office 预览和内网发布；本阶段不自动开始后续工作。
