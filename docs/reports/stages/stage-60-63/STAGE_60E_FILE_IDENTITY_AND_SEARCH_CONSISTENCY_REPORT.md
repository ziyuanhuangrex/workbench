# Stage 60E PackageFile、FileAsset 与搜索命中身份一致性报告

## 1. 目标与范围

Stage 60E 只核验并修复以下三处对同一文件身份的表达：资料维护的包内文件卡片、检索元数据窗口、知识检索的命中文件摘要。核验使用 Mac 本地真实 PostgreSQL、真实 API 和 `http://localhost:5173/` 的 API 数据源页面。

本阶段没有修改或删除 KnowledgePackage、PackageFile、FileAsset、FileVersion、uploads 或数据库数据；没有执行保存、删除、移除、上传、重置、seed、`prisma reset`、`prisma db push`、破坏性 SQL、Ubuntu 部署、release、rollback、Git commit 或 Git push。Stage 61 未开始。

## 2. 只读身份核验结果

目标知识包：

- 名称：`STAGE60-ACCEPTANCE-20260728T091840Z`
- KnowledgePackage ID：`6ef87fb1-de3e-4f85-8548-7f8eedf7d0a2`

真实 PackageFile：

- PackageFile ID：`b8a08c6e-616b-4f27-9aea-671bb35b7d1d`
- `displayName`：`STAGE60-TITLE-091840`
- `note`：`STAGE60-DESCRIPTION-091840`
- `tags`：`STAGE60-TAG-091840`、`持久化验收`
- `fileAssetId`：`4ef64a8c-e132-4cec-9dfd-99fffcd75dcc`

真实 FileAsset：

- FileAsset ID：`4ef64a8c-e132-4cec-9dfd-99fffcd75dcc`
- `name`：`截屏2026-07-20 14.20.43.png`
- `originalFilename`：`stage38_upload_test_v2.pdf`
- extension：`pdf`
- MIME：`application/pdf`
- status：`ACTIVE`

当前 FileVersion：

- FileVersion ID：`5464ba8d-701e-4d36-830a-df28e4e9c04a`
- `originalFilename`：`stage38_upload_test_v2.pdf`
- extension / MIME：`pdf` / `application/pdf`
- size：1894 字节

以上检查未输出存储路径、SHA-256、密码、完整 `DATABASE_URL` 或其他秘密。

## 3. Search matchedFiles 真实结果

真实 Search API 查询 `截屏` 返回 HTTP 200。目标知识包的命中摘要为：

- PackageFile ID：`b8a08c6e-616b-4f27-9aea-671bb35b7d1d`
- `searchTitle`：`STAGE60-TITLE-091840`
- `actualFileName`：`截屏2026-07-20 14.20.43.png`
- `matchFields`：`文件名称`

Search 公共响应没有暴露 FileAsset ID。只读 repository/service 调用链确认 Search repository 从当前返回 KnowledgePackage 自身的 `packageFiles` 读取嵌套 FileAsset，Search service 再从同一个 PackageFile 生成 matchedFiles，并按 PackageFile ID 去重。知识包详情 API 同时返回同一个 PackageFile ID，以及嵌套 FileAsset ID `4ef64a8c-e132-4cec-9dfd-99fffcd75dcc`。

因此，搜索结果、知识包详情和 PostgreSQL repository 读取结果指向完全相同的 PackageFile 和 FileAsset。真实查询返回其他知识包，是同一个 FileAsset 通过各自独立 PackageFile 关系属于多个知识包，不是跨知识包混入；目标知识包内未出现重复 PackageFile 摘要。

## 4. 问题定性与根因

结论属于情况 A：数据关系正确，问题是资料维护页展示不透明，不是 Search 关联错误。

`STAGE60-TITLE-091840` 是 `PackageFile.displayName`，语义为关系级“检索标题”，不是实际文件名。修改前，`knowledgePackageDetailMapper` 将这个值同时写入前端文件模型的 `displayName`、`name` 和 `title`；`PackageFileEditor` 又只显示 `document.title ?? document.name`，因此实际的 `FileAsset.name` 被遮蔽。

Search repository/service 本身已经从当前知识包真实 PackageFile 关系构建摘要，并正确返回实际 FileAsset 名称，无需修改生产 Search 查询逻辑。

## 5. 身份语义与页面修改

三个页面现在统一使用：

- 检索标题：`PackageFile.displayName`
- 实际文件：`FileAsset.name`，必要时安全回退到 FileAsset 原始文件名、当前版本原始文件名或本地文件名
- 检索描述：`PackageFile.note`
- 检索标签：`PackageFile.tags`

资料维护卡片现在明确显示检索标题、实际文件、文件格式、文件大小、文件状态、检索描述和检索标签。仅当检索标题已配置且不同于实际文件名时显示检索标题，二者相同时不重复。

检索元数据窗口明确显示所属知识包、目标实际文件和当前检索标题，并将字段名称统一为“检索描述”“检索标签”。上传新版本窗口的目标文件名称也改为 FileAsset 实际名称。

预览、下载、上传新版本和版本管理仍接收原 document，并继续使用原 `fileAssetId`；没有把检索标题用于文件操作身份。

## 6. 修改文件

前端：

- `src/mappers/knowledgePackageDetailMapper.js`
- `src/mappers/knowledgePackageDetailMapper.test.js`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/PackageFileEditor.test.js`
- `src/components/maintenance/PackageFileMetadataModal.jsx`
- `src/components/maintenance/PackageFileMetadataModal.test.js`
- `src/hooks/useMaintenanceController.js`

后端测试：

- `backend/src/modules/search/search.service.spec.ts`
- `backend/test/search.e2e-spec.ts`

文档：

- `docs/reports/stages/stage-60-63/STAGE_60E_FILE_IDENTITY_AND_SEARCH_CONSISTENCY_REPORT.md`
- `docs/REPORT_INDEX.md`

## 7. 自动化验证

实际执行：

```bash
pnpm test
pnpm build

cd backend
pnpm test -- --runInBand src/modules/search/search.service.spec.ts
pnpm test:e2e -- --runInBand test/search.e2e-spec.ts
pnpm typecheck
pnpm build
pnpm lint

cd ..
git diff --check
```

真实结果：

- 前端完整测试：149 passed，0 failed。
- 前端生产构建：118 modules transformed，成功。
- 后端 Search 单元测试：1 suite、19 tests passed。
- 后端 Search E2E：1 suite、9 tests passed。
- 后端 typecheck、build、lint：全部通过。
- `git diff --check`：通过。

新增或加强的覆盖包括：检索标题与实际文件名分离、同名不重复展示、文件操作保留 FileAsset 身份、Search 摘要 PackageFile ID 与关系一致、摘要实际文件名来自对应 FileAsset、不同知识包命中不互相混入、同一知识包按 PackageFile ID 去重。

E2E 中预期的参数校验 400 属于既有错误契约，套件通过；本次真实 Stage 60E Search API 和浏览器操作没有出现非预期 400/500。

## 8. 真实 API 与浏览器验收

真实 API：

- `GET /api/v1/search/knowledge-packages?keyword=截屏...`：HTTP 200。
- `GET /api/v1/knowledge-packages/6ef87fb1-de3e-4f85-8548-7f8eedf7d0a2`：HTTP 200。
- 两个响应中的 PackageFile ID 均为 `b8a08c6e-616b-4f27-9aea-671bb35b7d1d`。
- 知识包详情中的嵌套 FileAsset ID 为 `4ef64a8c-e132-4cec-9dfd-99fffcd75dcc`。

真实浏览器 `http://localhost:5173/`：

- 搜索 `截屏` 返回目标知识包，并显示“检索标题：STAGE60-TITLE-091840”“实际文件：截屏2026-07-20 14.20.43.png”“命中原因：文件名称”。
- 打开目标知识包后，包内文件卡片同时显示相同检索标题和实际文件，并显示 pdf、1.8 KB、ACTIVE、检索描述和两个检索标签。
- 打开“编辑检索元数据”后，窗口显示同一知识包、目标文件 `截屏2026-07-20 14.20.43.png` 和当前检索标题 `STAGE60-TITLE-091840`，字段正确回填。
- 未点击保存、删除、移除、上传或重置。
- 浏览器 Console error：0。
- Search API 没有非预期 400/500。

浏览器控制接口没有导出逐条 Network 面板清单；真实 API 独立请求的 HTTP 200、页面真实渲染和空错误日志共同作为本次网络验收证据。

## 9. 身份一致性结论

1. STAGE60 知识包真实关联 `截屏2026-07-20 14.20.43.png` 对应的 FileAsset。
2. `STAGE60-TITLE-091840` 是 PackageFile 的检索标题，不是实际文件名。
3. Search、资料维护卡片和检索元数据窗口指向同一 PackageFile / FileAsset。
4. 问题是展示不透明，未发现搜索关联错误。
5. 修复后不再存在本次范围内的身份不一致。

## 10. 最终结论

**PASS**

真实 PostgreSQL/API 身份链路已核对，页面已统一检索标题与实际文件的语义，自动化门禁和真实 API 浏览器只读验收全部通过。本次 Stage 60E 问题已闭环，Stage 60 可以结束并进入后续受控内网部署准备，但本次没有执行任何内网或 Ubuntu 部署。Stage 61 未开始。
