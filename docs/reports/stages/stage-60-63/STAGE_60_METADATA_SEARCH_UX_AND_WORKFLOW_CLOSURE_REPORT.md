# Stage 60 文件检索元数据交互重构与工作流检索闭环报告

## 1. Stage 60 目标

清晰分离真实文件资产、知识包文件归属关系和可选检索元数据；移除长期固定显示且含义不清的“新增元数据关系”表单；让关系级标题、描述和标签真实参与知识检索；保持场景工作流“工作产出”参数与后端 MaterialType UUID 契约一致。

## 2. 此前设计为什么令人困惑

旧页面把创建 PackageFile、编辑 FileAsset 属性和填写检索元数据放在同一个固定表单中，用户无法判断表单是否必填，也无法确认修改属于知识包、关系还是全局文件。原验收文案还把不存在的独立保存按钮当作关系创建入口。真实关系创建入口是“添加已有文件”窗口中的“添加到知识包”，“保存知识包”不负责创建或更新 PackageFile。

## 3. 最终职责划分

- `FileAsset`：全局文件身份和状态，包括名称、原始文件名、格式、MIME、存储身份、校验信息、版本、负责人、状态、描述和更新时间。
- `PackageFile`：某个 FileAsset 属于某个 KnowledgePackage 的关系，并保存该关系在当前知识包内的排序、必选标记和检索元数据。
- 关系级检索元数据：`displayName` 为检索标题，`note` 为检索描述，`tags` 为检索标签；全部可选，不填写或清空不会解除文件归属。
- 文件 URL：API 文件通过受控预览/下载接口访问，本窗口不保存可编辑 URL，避免把受控文件错误降级为普通外链。
- 权限继续沿用现有认证、状态和权限过滤逻辑，本阶段未绕过权限控制。

## 4. 实际检查的文件

只检查了本功能调用链：Prisma 中 KnowledgePackage、PackageFile、FileAsset 和 FileVersion 模型；PackageFile DTO/service/repository/controller 及测试；KnowledgePackage 详情查询；Search repository/service/DTO 及测试；资料维护页、包内文件卡片、FileAsset 选择器、维护 controller、知识包 API repository/mapper；搜索 service/mapper/result panel 和对应测试。未重新扫描 Stage 1-59、部署代码或无关业务模块。

## 5. 新增或修改的文件

后端与数据库：

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260728160000_add_package_file_search_tags/migration.sql`
- `backend/src/modules/package-file/dto/create-package-file.dto.ts`
- `backend/src/modules/package-file/dto/update-package-file.dto.ts`
- `backend/src/modules/package-file/package-file.service.ts`
- `backend/src/modules/package-file/package-file.service.spec.ts`
- `backend/src/modules/knowledge-package/knowledge-package.repository.ts`
- `backend/src/modules/knowledge-package/knowledge-package.service.ts`
- `backend/src/modules/knowledge-package/knowledge-package.service.spec.ts`
- `backend/src/modules/search/search.repository.ts`
- `backend/src/modules/search/search.service.ts`
- `backend/src/modules/search/search.service.spec.ts`
- `backend/test/package-file.e2e-spec.ts`
- `backend/test/search.e2e-spec.ts`

前端：

- `src/components/maintenance/PackageFileMetadataModal.jsx`（新增）
- `src/components/maintenance/PackageFileMetadataModal.test.js`（新增）
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/PackageFileEditor.test.js`
- `src/components/maintenance/FileAssetSelectorModal.jsx`
- `src/components/maintenance/FileAssetSelectorModal.test.js`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/pages/MaintenancePage.jsx`
- `src/hooks/useMaintenanceController.js`
- `src/repositories/api/apiKnowledgePackageRepository.js`
- `src/repositories/api/apiKnowledgePackageRepository.test.js`
- `src/services/knowledgePackageService.js`
- `src/services/searchService.js`
- `src/services/searchService.test.js`
- `src/mappers/knowledgePackageDetailMapper.js`
- `src/mappers/searchResultMapper.js`
- `src/components/result/ResultPanel.jsx`
- `src/styles.css`

文档：

- `docs/reports/stages/stage-60-63/STAGE_60_METADATA_SEARCH_UX_AND_WORKFLOW_CLOSURE_REPORT.md`
- `docs/REPORT_INDEX.md`

## 6. 数据模型和字段归属

兼容性 migration 只向 `PackageFile` 新增 `tags String[]` 和内部检索字段 `tagSearchText String`，没有删除或重命名字段。service 会去空白、去重、限制最多 20 个标签且单个标签不超过 64 字符，并同步生成 `tagSearchText`。API 只返回规范化后的 `tags`，不把内部检索拼接字段作为用户编辑概念。

同一 FileAsset 出现在不同知识包时，每个 PackageFile 可分别配置标题、描述和标签，不会覆盖 FileAsset 的原始文件名、存储位置、SHA-256、版本或全局状态。

## 7. 资料维护页面最终交互

固定“新增元数据关系”表单已删除。页面保留基础信息、包内文件、上传新文件、添加已有文件、预览、下载、版本、上传新版本、排序和移除等原能力。API 文件卡片不再显示误导性的“未配置 URL”。localStorage 模式移除了失效的“新建文件草稿/新增包内文件”按钮，但保留“选择本地文件”元数据登记入口。

## 8. “添加已有文件”的最终交互

窗口标题为“添加已有文件”；已关联文件显示“已关联”并不可重复选择；未选择时“添加到知识包”禁用；提交时显示“添加中…”并锁定；“暂不加入”或关闭不创建关系。该流程只建立 FileAsset 与 KnowledgePackage 的 PackageFile 关系，不要求同时填写检索元数据。

## 9. “配置/编辑检索元数据”的最终交互

每个文件卡片按状态显示“配置检索元数据”或“编辑检索元数据”。窗口明确显示所属知识包、目标文件、文件格式和文件来源；负责人、状态、更新时间和访问权限只读；原始文件名、存储位置、SHA-256 和版本边界有明确说明。用户只编辑检索标题、文件描述和文件标签，不需要输入 FileAsset ID。首次保存按钮为“保存元数据”，编辑时为“保存修改”，处理中为“保存中…”。API 错误保留窗口和草稿内容，取消或关闭不提交。

## 10. 元数据如何参与知识检索

关键词查询现在覆盖 KnowledgePackage code/name/description/owner；PackageFile `displayName`、`note`、`tagSearchText`；FileAsset name/originalFilename/description；当前 FileVersion originalFilename/changeLog。空元数据不会导致查询失败，不匹配返回正常空分页。响应新增安全的 `matchedFiles` 摘要，前端结果显示命中文件及“检索标题/文件描述/文件标签/文件名称/原始文件名/版本说明”等命中原因。

## 11. 工作产出检索修复

前端可继续使用 `businessStageUuid:materialTypeUuid` 形式的组合 workflow ID，但发送 Search API 前只提取最后一段 MaterialType UUID。筛选变化重置到第 1 页，请求序号防止快速切换时旧响应覆盖新响应，200 空列表继续显示正常空状态。自动测试覆盖组合 ID 归一化、合法 MaterialType UUID 查询、空结果和非法 UUID 400；本次尚未在迁移后的真实 API 中逐项请求本机 6 个 MaterialType。

## 12. API 错误映射

PackageFile 创建继续预检查知识包、FileAsset 和重复关系。可识别的 Prisma `P2002` 映射为 409，`P2003` 映射为 404，乐观锁冲突保持明确 409。DTO 校验失败返回 400，E2E 已验证校验失败后原有标题、描述和标签不被破坏。未知异常仍由全局异常处理器安全收敛，不暴露堆栈或秘密。

## 13. 实际执行的命令

```bash
pnpm test
pnpm build

cd backend
pnpm test -- --runInBand src/modules/package-file/package-file.service.spec.ts src/modules/knowledge-package/knowledge-package.service.spec.ts src/modules/search/search.service.spec.ts
pnpm test:e2e -- --runInBand test/package-file.e2e-spec.ts test/search.e2e-spec.ts
pnpm typecheck
pnpm build
pnpm lint
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm exec prisma validate --schema prisma/schema.prisma
pnpm exec prisma migrate status --schema prisma/schema.prisma

cd ..
git diff --check
VITE_DATA_SOURCE=local pnpm exec vite --host 127.0.0.1 --port 5177
```

浏览器在 `http://127.0.0.1:5177/` 只读打开资料维护、知识包详情、包内文件卡片和检索元数据窗口；未点击保存、上传、移除、重置或任何数据写入操作。

## 14. 每条命令的真实结果

- 前端 `pnpm test`：140 passed，0 failed。
- 前端 `pnpm build`：121 modules transformed，构建成功。
- 后端定向单元测试：3 suites、43 tests passed。
- PackageFile/Search E2E：2 suites、10 tests passed；实际进入 HTTP API 用例，但使用测试内存 repository，不等同于 PostgreSQL 业务写入验收。
- E2E 日志存在测试替身 ID 无法写入真实操作审计表的非阻塞 `Operation audit write failed`；PackageFile/Search HTTP 断言仍全部通过，未将该日志伪装为审计写入成功。
- 后端 `pnpm typecheck`、`pnpm build`、`pnpm lint`：退出码均为 0。
- Prisma Client generate：成功，生成 Prisma Client v6.19.3。
- Prisma schema validation：通过。
- Prisma migration status：真实连接 `localhost:5432`，发现 27 个 migrations；`20260728160000_add_package_file_search_tags` 尚未应用，命令退出码 1。
- `git diff --check`：通过。
- 浏览器只读渲染：固定表单不存在；“选择本地文件”入口存在；文件卡片存在“配置检索元数据”；窗口显示所属知识包、目标文件、格式、来源、只读边界、“取消”和“保存元数据”；API 卡片源码条件已隐藏“未配置 URL”。
- 只读浏览器会话的 warning/error 日志检查返回空列表。
- 浏览器启动诊断：最初复用的 `5173/5174` 是旧页面实例，未作为验收证据；一次当前源码 API 模式临时实例因后端访问配置不完整显示“后端服务暂不可用”，未记为通过。最终改用不写数据库的 localStorage 模式 `5177` 完成只读结构检查。

## 15. 测试结果

已验证关系标签规范化、空元数据、关系创建/读取/更新、重复关系 409、对象不存在 404、校验失败不破坏原数据、乐观锁冲突、标题/描述/标签检索条件、匹配文件摘要、空搜索结果、MaterialType UUID 契约、前端复合 ID 拆分、过期请求保护、组件文案、构建、类型和 lint。

本次 E2E 虽真实经过 Nest HTTP pipeline，但 PackageFile/Search repository 被测试实现替代，因此没有向 PostgreSQL 写入测试数据。迁移状态检查是本次唯一真实 PostgreSQL 连接操作，且为只读。

## 16. 未执行事项

- 未应用待处理 migration。
- 未在真实 PostgreSQL 上保存、重新读取或刷新验证新的关系元数据。
- 未在真实 API 中用标题、描述和标签分别执行命中验证。
- 未逐项对本机 6 个 MaterialType 执行真实 HTTP 和浏览器检索。
- 未执行 API 模式完整浏览器人工验收、Network/Console 最终验收。
- 未执行 Prisma reset、db push、seed、直接 SQL 或破坏性 migration。
- 未连接或修改 Ubuntu，未执行 release/rollback、Docker、Stage 59H、Git commit 或 Git push。

## 17. 已知风险

1. Mac 数据库在应用 migration 前无法支持新 `PackageFile.tags/tagSearchText` 字段，真实 API 元数据读写可能失败，因此不得部署或宣称数据库闭环完成。
2. 自动 E2E 不替代真实 PostgreSQL migration 后的 API 持久化验收。
3. 浏览器只完成 localStorage 模式的只读结构验证，API 模式保存、刷新持久化、错误保留和检索命中仍需人工确认。
4. 本次完成的测试中未观察到 Internal server error，但尚不能据此断言迁移后的真实 API 永不出现该错误。

## 18. 与真实界面一致的浏览器人工验收步骤

- [ ] 应用 migration 并重启本地后端后，health/readiness 正常。
- [ ] 打开“资料维护”，进入测试知识包并查看“包内文件”。
- [ ] 页面不固定显示“新增元数据关系”。
- [ ] 点击“添加已有文件”，已关联文件显示“已关联”。
- [ ] 未选择文件时“添加到知识包”不可用；选择未关联文件后可用。
- [ ] 点击“暂不加入”或关闭窗口不会创建关系。
- [ ] 点击“添加到知识包”时显示“添加中…”且按钮锁定，成功后文件列表刷新。
- [ ] 文件卡片显示“配置检索元数据”或“编辑检索元数据”。
- [ ] 点击后窗口显示“所属知识包”“目标文件”“文件格式”“文件来源”，无需填写 FileAsset ID。
- [ ] 负责人、文件状态、更新时间和访问权限不可编辑。
- [ ] 点击“取消”或关闭窗口不保存。
- [ ] 首次保存显示“保存元数据”，编辑保存显示“保存修改”，处理中显示“保存中…”并锁定。
- [ ] 校验或 API 错误留在窗口内且不清空已填写内容。
- [ ] 保存成功有提示，文件卡片立即显示摘要或“已配置检索元数据”。
- [ ] 刷新浏览器后标题、描述和标签仍存在。
- [ ] 用标题、描述、标签关键词检索时能看到对应知识包、命中文件和命中原因。
- [ ] 逐个选择 6 个“工作产出”，请求使用 MaterialType UUID，不出现非预期 400/500。
- [ ] 无结果显示正常空状态，切换筛选回到第 1 页，清空筛选恢复默认结果。
- [ ] Network 无非预期 500，Console 无本功能运行时错误。

## 19. 结论

**PASS WITH LIMITATIONS**

交互职责、前后端实现、关系级标签 migration、检索查询链路、工作产出 ID 契约、自动测试、构建和只读浏览器结构均已完成或通过。由于新增 migration 尚未应用，真实 PostgreSQL 元数据保存/重读、API 模式浏览器持久化、标题/描述/标签真实命中和 6 个工作产出逐项真实验收未完成。本报告替代此前 Stage 60/60B 的结论，但保留历史报告作为过程记录；Stage 60 不能更新为完全 PASS，也不能据此部署 Ubuntu。
