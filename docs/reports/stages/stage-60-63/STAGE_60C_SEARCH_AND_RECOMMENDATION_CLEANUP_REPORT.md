# Stage 60C 知识检索与伪 AI 推荐清理验收报告

## 1. 目标与范围

本次只闭环 Stage 60 的知识检索问题：让真实 API 搜索能够通过知识包自身信息、包内文件名称和已保存的文件检索元数据返回所属知识包，同时移除知识检索页中未调用 AI 服务却以“AI 推荐”命名的模块。未修改已通过验收的元数据窗口、PackageFile 关系模型或其他 Stage 60 功能，未开始 Stage 61。

## 2. 搜索无结果的真实原因

真实 FileAsset 显示名称为 `截屏2026-07-20 14.20.43.png`，人工验收输入为 `截图2026-07-20 14.20.43.png`。修改前的后端已经查询知识包和文件字段，但所有字段都只使用字面 `contains`；“截图”和“截屏”不相同，因此该输入无法命中真实文件。

问题不在前端参数丢失：API 模式的前端会把搜索框内容作为 Search API 的 `keyword` 参数发送，且不会调用本地数据服务生成结果。问题发生在后端关键词匹配语义不足。

修复没有写死文件名、FileAsset ID 或 KnowledgePackage ID。后端增加了受控的“截图/截屏”双向等价词展开，原始关键词和等价变体使用同一组真实数据库查询条件。

## 3. 修改文件

后端：

- `backend/src/modules/search/search.service.ts`
- `backend/src/modules/search/search.repository.ts`
- `backend/src/modules/search/search.service.spec.ts`
- `backend/test/search.e2e-spec.ts`

前端：

- `src/main.jsx`
- `src/pages/WorkbenchPage.jsx`
- `src/components/result/ResultPanel.jsx`
- `src/components/result/ResultPanel.test.js`
- `src/services/searchService.test.js`
- `src/styles.css`
- 删除 `src/components/recommendation/AIRecommendationLayer.jsx`
- 删除 `src/components/recommendation/RecommendationPanel.jsx`
- 删除 `src/services/recommendationService.js`
- 删除 `src/utils/recommendationUtils.js`

文档：

- `docs/reports/stages/stage-60-63/STAGE_60C_SEARCH_AND_RECOMMENDATION_CLEANUP_REPORT.md`
- `docs/REPORT_INDEX.md`

## 4. 当前搜索范围

关键词查询继续以 KnowledgePackage 为结果单位，覆盖：

- 知识包：编码、名称、简介、负责人；当前模型没有独立的知识包标签字段，编码承担稳定关键词标识。
- 关系级文件元数据：检索标题 `displayName`、检索描述 `note`、检索标签 `tags/tagSearchText`。
- FileAsset：显示名称、原始文件名、描述、负责人、扩展名、MIME 类型和状态。
- 当前 FileVersion：原始文件名和版本说明 `changeLog`。

知识包的现有场景、阶段、产品和工作产出仍通过原有结构化筛选参数查询，没有改变其数据关系。

## 5. 文件命中如何返回知识包

后端在 KnowledgePackage 查询的 `packageFiles.some` 条件内匹配 PackageFile、FileAsset 和当前 FileVersion。任一包内文件字段命中时，返回该文件所属的 KnowledgePackage，不创建单独的文件级结果页。

响应中的 `matchedFiles` 只提供当前关键词实际命中的文件摘要，包括关系 ID、显示名称和命中字段。前端在原知识包卡片中以紧凑的“命中文件”区域展示该摘要，没有重构卡片主体。

## 6. 已移除的推荐内容

已删除知识检索页中的：

- `RECOMMENDATION LAYER`
- “AI 推荐”标题和“本地数据分析”提示
- 无结果时的伪 AI 推荐说明
- 推荐结果聚合组件、推荐 service、推荐工具函数
- `aiRecommendation` 状态计算、应用推荐回调和相关 props
- 对应桌面端及响应式样式

无结果时现在只显示“暂未找到相关知识包”和“请尝试更换关键词。”。现有独立“AI助手”入口不属于本次误导性的搜索推荐模块，未作修改；本次没有新增任何 AI 接口。

## 7. 自动化测试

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

- 前端完整测试：141 passed，0 failed，退出码 0。
- 后端 Search 单元测试：1 suite、17 tests passed，退出码 0。
- 后端 Search E2E：1 suite、9 tests passed，退出码 0。
- 前端构建：117 modules transformed，退出码 0。
- 后端 typecheck、build、lint：退出码均为 0。
- `git diff --check`：退出码 0。

测试覆盖知识包名称、包内文件名称、“截图/截屏”等价输入、文件关系元数据、空结果、清空关键词、推荐模块删除和 API 模式不调用本地数据服务。E2E 中预期的非法参数 400 用例仍按既定契约通过，不是本功能异常。

## 8. 真实 API 验证

在 Mac 本地真实后端和 PostgreSQL 数据上执行只读 Search API 请求，没有使用 mock，也没有写入或删除数据：

| 查询 | HTTP | 结果 |
| --- | --- | --- |
| `STAGE60-ACCEPTANCE-20260728T091840Z` | 200 | total=1，返回同名知识包 |
| `截图2026-07-20 14.20.43.png` | 200 | total=3，返回所有包含对应真实文件/元数据命中的知识包 |
| `STAGE60-DESCRIPTION-091840` | 200 | total=1，命中原因包含“文件描述” |
| `STAGE60-NOT-FOUND-20260728` | 200 | total=0，正常空分页 |
| 清空关键词 | 200 | total=3，恢复正常知识包列表 |

文件名查询的返回中包含 `STAGE60-ACCEPTANCE-20260728T091840Z`、`1` 和 `STAGE60B-ACCEPTANCE-20260728T073241Z`；这些知识包都与同一真实文件或其关系级元数据存在匹配。返回摘要明确显示 `截屏2026-07-20 14.20.43.png` 及“检索标题、文件名称、原始文件名、版本文件名”等真实命中原因。

## 9. 真实 API 模式浏览器验收

验收地址：`http://localhost:5173/`。

- 页面成功通过开发身份验证并显示真实 API 中的 3 个知识包。
- 搜索真实知识包名称后显示 1 个对应知识包。
- 搜索 `截图2026-07-20 14.20.43.png` 后显示 3 个包含匹配文件或元数据的知识包，不再是 0 个结果。
- 卡片继续以知识包为单位，并显示“命中文件”及命中字段。
- 搜索不存在关键词后显示 0 个知识包，只出现简洁空状态。
- 页面中 `AI 推荐`、`RECOMMENDATION LAYER`、`本地数据分析` 的可见元素数量均为 0。
- 清空搜索词后恢复 3 个知识包。
- 浏览器 warning/error 日志为 0，未观察到本功能运行时错误或非预期 500。

浏览器控制工具未导出逐条 Network 面板记录；同一批真实 Search API 请求已分别取得 HTTP 200，且页面同步呈现了对应返回数据。没有把未获取的 Network 面板截图描述为已完成。

## 10. 限制与未执行事项

- 未新增真正的 AI 服务或接口。
- 未修改元数据弹窗、KnowledgePackage/FileAsset/PackageFile 数据关系、migration 或真实数据。
- 未执行 seed、Prisma reset、db push、直接 SQL、Ubuntu 部署、release 或 rollback。
- 未执行 Git commit 或 Git push。
- 未开始 Stage 61。

## 11. 结论

**PASS**

Stage 60 的最后一项知识检索验收问题已闭环。真实 API 现在能够通过知识包自身字段、包内文件名称和已保存的文件元数据返回所属知识包；`截图2026-07-20 14.20.43.png` 已在浏览器中真实命中包含 `截屏2026-07-20 14.20.43.png` 的知识包。误导性的搜索“AI 推荐”模块及其无用代码已移除，无结果状态已简化。Stage 61 未开始。
