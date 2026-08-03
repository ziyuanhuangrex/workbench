# Stage 60F 真实文件身份、搜索字段语义与错误命中修复报告

## 1. 目标与范围

Stage 60F 重新核验 `PackageFile`、`FileAsset`、当前 `FileVersion` 与预览内容之间的语义，修复历史显示标题造成的错误搜索命中，并统一知识检索、资料维护和检索元数据窗口中的文件身份展示。

本阶段只检查和修改 FileAsset/FileVersion 新版本写入、Search repository/service、知识包详情与搜索 mapper、相关页面组件和测试。没有修改或删除现有 KnowledgePackage、PackageFile、FileAsset、FileVersion、上传文件或其他业务数据；没有执行 `prisma reset`、`prisma db push`、seed、破坏性 SQL、Git commit、Git push、Ubuntu 连接、release 或 rollback。Stage 61 未开始。

## 2. 新证据与 Stage 60E 复核

Stage 60E 已证明目标知识包、PackageFile、FileAsset 以及 Search 摘要使用相同的关系 ID，这一 ID 一致性结论仍然成立。但 Stage 60E 将 `FileAsset.name` 直接称为“实际文件”，并据此认定搜索 `截屏` 的命中正确；这一语义结论不成立。

新的真实浏览器预览证据为：

- 浏览器标题：`Stage 38 Upload Test - Version 2`
- 内容：`Stage 38 Upload Test`
- 当前内容类型：PDF
- 当前版本文件名：`stage38_upload_test_v2.pdf`

独立预览请求返回 HTTP 200，响应头为：

- `Content-Type: application/pdf`
- `Content-Length: 1894`
- `Content-Disposition: inline; filename="stage38_upload_test_v2.pdf"`

因此，`FileAsset.name = 截屏2026-07-20 14.20.43.png` 是历史显示标题或旧名称，不是当前实际文件名。Stage 60E 的 PASS 不能作为 Stage 60 最终通过依据，本报告以当前 FileVersion、响应类型和真实预览内容纠正其语义结论；历史 Stage 60E 报告保留，不删除或改写。

## 3. 文件身份最终语义

- 检索标题：`PackageFile.displayName`
- 检索描述：`PackageFile.note`
- 检索标签：`PackageFile.tags`
- 文件资产显示标题：`FileAsset.name`，可能是人工标题、历史标题或别名，不代表当前文件
- 初始上传文件名：`FileAsset.originalFilename`，表示创建 FileAsset 时的原始名称
- 当前实际文件名：优先使用当前有效 `FileVersion.originalFilename`
- 当前文件类型：优先使用当前有效 FileVersion 的 extension 和 MIME
- 实际内容：以当前版本预览/下载响应为准

`FileAsset.name` 不再被标记为“实际文件”“当前文件”或“原始文件名”。兼容字段 `actualFileName` 现在也返回规范的当前版本文件名。

## 4. 只读数据审计

### 4.1 目标数据

目标知识包 `STAGE60-ACCEPTANCE-20260728T091840Z` 的真实关系为：

- FileAsset ID：`4ef64a8c-e132-4cec-9dfd-99fffcd75dcc`
- `FileAsset.name`：`截屏2026-07-20 14.20.43.png`
- 当前 FileVersion ID：`5464ba8d-701e-4d36-830a-df28e4e9c04a`
- 当前 FileVersion 文件名：`stage38_upload_test_v2.pdf`
- 当前 extension / MIME：`pdf` / `application/pdf`
- 当前大小：1894 字节
- PackageFile 检索标题：`STAGE60-TITLE-091840`

版本记录显示：v1 为 PNG `截屏2026-07-20 14.20.43.png`；当前 v2 为 PDF `stage38_upload_test_v2.pdf`；v3、v4 为同名 PDF 且不是当前版本。PNG 名称属于历史版本语境，不能代表当前内容。

### 4.2 其他 FileAsset

只读审计共检查 10 个 FileAsset：

- 8 个是允许存在的、人类可读显示标题，与物理文件名不同不构成错误。
- 1 个是名称与当前版本一致的 PNG。
- 1 个即本次目标，存在 `.png` 历史显示标题与当前 PDF 类型/内容冲突。

允许的版本变化本身不是脏数据；问题在于页面和搜索把历史显示标题解释成当前文件名。审计没有修改数据，也没有输出存储路径、SHA-256、密码、完整 `DATABASE_URL` 或其他秘密。

## 5. 错误命中根因与搜索调整

旧 Search 条件将 `FileAsset.name` 作为默认文件名字段。目标资产的新版本已经是 PDF，但历史 `name` 仍包含 `截屏`，因此目标知识包产生了用户无法从当前文件内容解释的命中。

默认文件级关键词现只使用可靠字段：

- `PackageFile.displayName`：检索标题
- `PackageFile.note`：检索描述
- `PackageFile.tagSearchText` / tags：检索标签
- `FileAsset.originalFilename`：初始上传文件名
- `FileAsset.description`：文件资产描述
- 当前 `FileVersion.originalFilename`：当前版本文件名
- 当前 `FileVersion.changeLog`：版本说明

`FileAsset.name`、owner、extension、MIME 和状态已从默认关键词匹配中移除。该规则没有写死目标 FileAsset ID、知识包 ID 或 `截屏` 关键词。当前版本选择按最新 `createdAt` 稳定排序，摘要按 PackageFile ID 去重，并只从当前知识包自身关系构建。

搜索摘要新增并统一输出 `currentFileName`、`currentFileExtension`、`currentFileMimeType` 和 `assetDisplayTitle`；命中原因使用“检索标题”“检索描述”“检索标签”“初始上传文件名”“当前版本文件名”等真实字段语义。

## 6. 页面展示调整

知识检索结果中的命中文件区域现在显示：

- 检索标题（已配置且与当前文件名不同时）
- 当前文件
- 当前文件类型
- 本次真实命中原因

资料维护页的包内文件卡片现在显示：

- 检索标题：`STAGE60-TITLE-091840`
- 当前文件：`stage38_upload_test_v2.pdf`
- 文件资产显示标题（历史）：`截屏2026-07-20 14.20.43.png`
- 当前格式、大小和状态
- 检索描述和检索标签

检索元数据窗口与上传新版本窗口同样优先使用当前 FileVersion 的文件名和类型。预览、下载、版本和上传新版本入口仍使用原 FileAsset/FileVersion 身份，没有改动关系或操作目标。

## 7. 防止再次发生

上传新版本时，repository 现在只更新 FileAsset 状态、负责人/描述、启用状态和版本计数，不再用新版本数据覆盖 FileAsset 的 `name`、`originalFilename`、extension、MIME、存储身份或 checksum。新版本自身的文件名、类型和存储信息继续保存在 FileVersion 中。

前端新版本流程不再把当前文件名回填为可编辑的 FileAsset 显示标题；页面和 mapper 均从当前 FileVersion 获取当前文件身份。此项不需要数据库 migration，也没有更改旧版本或历史记录。

## 8. 修改文件

后端：

- `backend/src/modules/search/search.repository.ts`
- `backend/src/modules/search/search.service.ts`
- `backend/src/modules/search/search.service.spec.ts`
- `backend/test/search.e2e-spec.ts`
- `backend/src/modules/file-upload/file-upload.repository.ts`
- `backend/src/modules/file-upload/file-upload.service.spec.ts`

前端：

- `src/mappers/knowledgePackageDetailMapper.js`
- `src/mappers/knowledgePackageDetailMapper.test.js`
- `src/mappers/searchResultMapper.js`
- `src/components/result/ResultPanel.jsx`
- `src/components/result/ResultPanel.test.js`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/PackageFileEditor.test.js`
- `src/components/maintenance/PackageFileMetadataModal.jsx`
- `src/components/maintenance/PackageFileMetadataModal.test.js`
- `src/components/maintenance/FileUploadModal.jsx`
- `src/components/maintenance/FileUploadModal.test.js`
- `src/hooks/useMaintenanceController.js`

文档：

- `docs/reports/stages/stage-60-63/STAGE_60F_CANONICAL_FILE_IDENTITY_AND_SEARCH_CORRECTION_REPORT.md`
- `docs/REPORT_INDEX.md`

## 9. 自动化验证

实际执行：

```bash
pnpm test
pnpm build

cd backend
pnpm test -- --runInBand src/modules/search/search.service.spec.ts src/modules/file-upload/file-upload.service.spec.ts
pnpm test:e2e -- --runInBand test/search.e2e-spec.ts
pnpm typecheck
pnpm build
pnpm lint

cd ..
git diff --check
```

真实结果：

- 前端完整测试：149 passed，0 failed。
- 前端构建：118 modules transformed，成功。
- 后端 Search + File Upload 单元测试：2 suites、37 tests passed。
- 后端 Search E2E：1 suite、10 tests passed。
- 后端 typecheck、build、lint：全部通过。
- `git diff --check`：通过。

覆盖包括：过期 FileAsset 显示标题不产生默认文件名命中；当前 FileVersion 文件名正常命中并携带当前类型；检索标题、描述和标签继续命中；同一 PackageFile 去重；不同知识包的关系不混入；当前文件与预览/下载入口身份一致；新版本写入不覆盖 FileAsset 显示和初始上传身份。

## 10. 真实 API 结果

所有以下请求均使用 Mac 本地真实 API 和 PostgreSQL，HTTP 状态均为 200：

| 关键词 | 目标知识包结果 | 真实结果 |
| --- | --- | --- |
| `截屏` | 不应因目标 FileAsset 的历史 `name` 命中 | 目标知识包未返回；总计仍有 2 个其他知识包通过自身可靠字段命中 |
| `stage38_upload_test_v2` | 应通过当前版本文件名命中 | 目标知识包返回；当前文件为 `stage38_upload_test_v2.pdf`，类型为 pdf / `application/pdf`，命中原因为“初始上传文件名、当前版本文件名” |
| `STAGE60-TITLE-091840` | 应通过检索标题命中 | 目标知识包返回，命中原因为“检索标题” |
| `STAGE60-DESCRIPTION-091840` | 应通过检索描述命中 | 目标知识包返回，命中原因为“检索描述” |
| `STAGE60-TAG-091840` | 应通过检索标签命中 | 目标知识包返回，命中原因为“检索标签” |
| 不存在关键词 | 应返回正常空结果 | HTTP 200，total = 0 |

没有出现非预期 400/500，也没有使用 mock 数据生成结果。

## 11. 真实浏览器与预览结果

在真实 API 页面 `http://localhost:5173/` 验证：

- 搜索 `截屏` 时，目标 Stage 60 知识包不再返回；页面显示的 2 个其他结果来自可靠匹配字段。
- 搜索当前 PDF 文件名时，目标知识包返回，结果卡片显示当前 PDF 文件名和类型。
- 检索标题、描述和标签分别能够返回目标知识包。
- 资料维护卡片显示检索标题、当前 PDF、历史文件资产显示标题、pdf、1.8 KB 和 ACTIVE。
- 搜索结果与资料维护页均将当前文件显示为 `stage38_upload_test_v2.pdf`。
- 浏览器 Console 相关错误为 0；相关 API 没有非预期 400/500。

自动化浏览器对预览入口的点击被浏览器安全策略阻止，未尝试绕过。预览一致性由用户提供的真实浏览器预览证据和独立 HTTP 200 响应头共同确认：打开的是同一个 `stage38_upload_test_v2.pdf`，内容为 `Stage 38 Upload Test`，类型为 PDF。

## 12. 未执行事项与风险

未执行保存、删除、移除、上传、重置或任何数据修改；未修复历史数据库值 `FileAsset.name`，因此它仍作为明确标记的“文件资产显示标题（历史）”保留。没有安全必要时不应自动清洗历史业务数据。

现有历史数据仍可能包含其他显示标题与当前版本不一致的记录；这类差异本身可以是合法别名或版本变化。后续若要清理，应先建立显式数据治理规则并逐条审批，不能用自动 migration 猜测用户意图。

## 13. 结论

**PASS**

Stage 60F 已以真实 PostgreSQL、真实 API、真实浏览器预览证据和自动化测试完成闭环：当前实际文件身份来自当前 FileVersion；历史 `FileAsset.name` 不再造成目标知识包的错误默认命中；当前 PDF 文件名及检索标题、描述、标签均能正确检索；页面展示与真实预览内容一致；未来新版本上传不会继续覆盖文件资产的初始身份字段。

Stage 60 可以结束并回归受控的内网部署准备，但本阶段没有执行任何 Ubuntu 部署。Stage 61 未开始。
