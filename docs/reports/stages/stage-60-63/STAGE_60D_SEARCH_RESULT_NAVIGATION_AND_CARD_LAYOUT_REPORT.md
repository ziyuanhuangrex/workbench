# Stage 60D 搜索结果定位、文件命中解释与卡片布局优化报告

## 1. Stage 60D 目标

本阶段只优化 Stage 60C 已通过的搜索结果交互：用户只使用搜索框并主动提交后，在最新 Search API 请求成功或正常返回空结果时定位到结果区域；命中文件摘要区分关系级检索标题和真实 FileAsset 文件名；长文本不再挤压知识包卡片的“收藏/展开”操作区。未改变搜索字段、`截图/截屏` 等价词或业务数据关系。

## 2. “截图”命中 STAGE60 的真实原因

真实 API 查询 `截图` 返回 3 个知识包。它们不是同一知识包内的重复结果，而是同一个真实 FileAsset `截屏2026-07-20 14.20.43.png` 通过 3 条不同 PackageFile 关系分别属于 3 个知识包。

对普通用户而言：文件可以被多个知识包引用，因此通过文件名称搜索时，每个确实包含该文件的知识包都应分别出现。

真实命中如下：

| 知识包 | 检索标题 | 实际文件 | 本次真实命中原因 |
| --- | --- | --- | --- |
| `STAGE60-ACCEPTANCE-20260728T091840Z` | `STAGE60-TITLE-091840` | `截屏2026-07-20 14.20.43.png` | 文件名称 |
| `1` | 与实际文件名相同 | `截屏2026-07-20 14.20.43.png` | 检索标题、文件名称、原始文件名、版本文件名 |
| `STAGE60B-ACCEPTANCE-20260728T073241Z` | 与实际文件名相同 | `截屏2026-07-20 14.20.43.png` | 检索标题、文件名称 |

`STAGE60-TITLE-091840` 是该文件在 STAGE60 知识包关系中的检索标题，不是 FileAsset 的实际显示名称。修改前，后端摘要只提供 `displayName`，前端将它显示成命中文件，造成用户看到不含“截图/截屏”的标题，却不知道实际命中了哪个文件。

真实响应中每个知识包均只有 1 个 matchedFiles 项，未发现同一知识包内重复返回同一个 PackageFile。

## 3. 搜索涉及的数据层级

1. KnowledgePackage：最终搜索结果和卡片展示单位。
2. PackageFile：知识包与文件的关系，保存可选的检索标题、描述和标签。
3. FileAsset：真实文件身份和安全显示名称。
4. FileVersion：当前版本文件名和版本说明。

同一 FileAsset 可通过不同 PackageFile 关系属于多个 KnowledgePackage；每个知识包分别返回是正确业务结果。本阶段未删除、合并或修改这些关系。

## 4. 实际检查的文件

仅检查了以下直接调用链：

- `src/main.jsx`
- `src/pages/WorkbenchPage.jsx`
- `src/components/result/ResultPanel.jsx`
- `src/mappers/searchResultMapper.js`
- `src/services/searchService.js`
- `src/styles.css`
- 上述模块的直接测试
- `backend/src/modules/search/search.service.ts`
- `backend/src/modules/search/search.repository.ts`
- Search 单元测试和 E2E

未重新扫描 Stage 1-59 或无关业务模块。

## 5. 新增或修改的文件

后端：

- `backend/src/modules/search/search.service.ts`
- `backend/src/modules/search/search.service.spec.ts`
- `backend/test/search.e2e-spec.ts`

前端：

- `src/main.jsx`
- `src/pages/WorkbenchPage.jsx`
- `src/components/result/ResultPanel.jsx`
- `src/components/result/ResultPanel.test.js`
- `src/mappers/searchResultMapper.js`
- `src/services/searchService.test.js`
- `src/styles.css`
- `src/utils/searchResultNavigation.js`（新增）
- `src/utils/searchResultNavigation.test.js`（新增）

文档：

- `docs/reports/stages/stage-60-63/STAGE_60D_SEARCH_RESULT_NAVIGATION_AND_CARD_LAYOUT_REPORT.md`
- `docs/REPORT_INDEX.md`

## 6. 命中文件展示变化

后端 matchedFiles 在原字段之外增加：

- `searchTitle`：PackageFile 单独配置的检索标题，可为空。
- `actualFileName`：FileAsset 的安全显示名称，必要时回退到原始文件名。

前端现在分别显示“检索标题”“实际文件”“命中原因”。检索标题为空或与实际文件名相同时不重复显示；命中原因只使用后端本次真实匹配得到的 `matchFields`，不会把所有可搜索字段都写成命中。后端按 `packageFileId` 对同一知识包内的摘要去重。

响应和页面不包含存储路径、SHA-256、数据库内部信息或秘密。

## 7. 自动定位实现

搜索框使用正式表单语义，并提供明确的“搜索”按钮；按 Enter 或点击按钮都会主动提交。输入仍可沿用原有即时检索体验，但输入过程不会定位。

每次有效提交获得单调递增 token。仅在以下条件同时成立时调用结果区 ref 的 `scrollIntoView`：

- 提交词非空；
- 未选择场景、IPS、产品、工作流阶段或工作产出；
- 结果面板已观察到该提交进入 `loading`；
- 最新请求随后进入 `success` 或正常 `empty`；
- token 和关键词仍属于最新提交；
- 当前为第 1 页。

失败状态、初次加载、逐字输入、清空关键词、结构化筛选、翻页和过期请求都不会触发定位。`prefers-reduced-motion: reduce` 时使用非动画定位，否则使用平滑定位；定位不会改变搜索框焦点。

首次浏览器验证发现提交 token 被错误传给了 FilterSummary，而没有传入 ResultPanel，因此页面未滚动。该真实失败没有被记为通过；修正 prop 连接后重新验收成功。

## 8. 卡片布局修复

知识包卡片使用明确 Grid 区域：`main`、`meta`、`hit`、`actions`。命中文件区不会再成为隐式第三列并把按钮推到下一行。操作区独立占用 `actions`，内部 `flex-wrap: nowrap`，两个按钮固定同高并保持 10px 间距。

命中文件项设置 `min-width: 0` 和 `overflow-wrap: anywhere`。桌面端命中区跨两列，操作区独立；窄屏依次排列信息、属性、命中摘要和操作区。没有使用绝对定位或依赖文字长度的 margin。

## 9. 实际执行命令与真实结果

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

- 前端完整测试：146 passed，0 failed，退出码 0。
- 前端构建：118 modules transformed，退出码 0。
- 后端 Search 单元测试：1 suite、18 tests passed，退出码 0。
- 后端 Search E2E：1 suite、9 tests passed，退出码 0。
- 后端 typecheck、build、lint：退出码均为 0。
- `git diff --check`：退出码 0。
- E2E 中预期的非法 UUID/参数 400 测试属于既有错误契约，套件通过；真实 Stage 60D 浏览器/API 查询没有出现非预期 400/500。

## 10. 真实 API 结果

真实本地后端、真实 PostgreSQL、API 数据源模式下：

- `keyword=截图`：HTTP 200，total=3；返回上述 3 个知识包及各自唯一的 PackageFile 命中摘要。
- `keyword=STAGE60D-NOT-FOUND-20260728`：HTTP 200，正常空结果。
- STAGE60 知识包摘要明确返回 `searchTitle=STAGE60-TITLE-091840`、`actualFileName=截屏2026-07-20 14.20.43.png`、`matchFields=[文件名称]`。
- 未创建、修改或删除任何 KnowledgePackage、FileAsset、PackageFile 或数据库记录。

## 11. 真实浏览器结果

统一验收地址：`http://localhost:5173/`，页面显示已认证开发身份并使用真实 Search API 数据。

- 初始加载未自动滚动。
- 输入 `截图` 但未提交时：`scrollY=0`，结果区顶部约为 1107px，没有逐字滚动。
- 主动提交并成功返回后：3 个真实知识包出现，`scrollY=1107`，结果区顶部约为 0px，自动定位通过。
- 提交不存在关键词后：状态为 `empty`，页面移动到可达到的最大滚动位置并显示“暂未找到相关知识包”。
- 页面清楚显示 STAGE60 的“检索标题：STAGE60-TITLE-091840”“实际文件：截屏2026-07-20 14.20.43.png”“命中原因：文件名称”。
- 1280x720：3 张卡片均无自身或操作区横向溢出；每张卡片的两个按钮高度均为 36px，顶部坐标分别完全一致。
- 390x844：3 张卡片宽度均为 324px，卡片、命中项和操作区均无横向溢出；每张卡片两个按钮高度均为 36px且顶部坐标一致。真实截图确认长标题安全换行、按钮同一行。
- Console warning/error：0。
- Search 命中和空结果请求均为 HTTP 200，没有非预期 400/500。

窄屏页面整体仍存在 Stage 60D 范围外的顶部开发身份切换器横向溢出；知识包结果卡片及本次修改区域没有横向溢出。本阶段未扩大范围修改全局页头。

## 12. 未执行事项

- 未点击真实“收藏”：该操作会修改收藏数据，与本阶段禁止修改真实数据冲突。
- 未点击真实“展开”：当前实现会记录最近使用，属于数据库写入；因此没有把展开后的人工操作写成已通过。
- 收藏和展开按钮的存在、启用状态、独立处理器、ARIA 状态及原有回归测试已通过；真实数据写入型交互仍保留人工限制。
- 未执行 migration、Prisma reset、db push、seed、直接 SQL、Docker、Ubuntu 部署、release、rollback、Git commit 或 Git push。
- 未开始 Stage 61。

## 13. 已知限制

1. 收藏及展开后的完整真实交互未执行，原因是必须遵守“不修改真实数据”；不能据此宣称真实写入流程已重新验收。
2. 390px 窄屏存在既有全局页头溢出，不来源于知识包结果卡片。本次卡片布局本身通过窄屏几何和截图检查。
3. 浏览器控制接口未导出逐条 Network 面板记录；真实 API 独立检查和页面渲染均确认两类 Search 请求为 HTTP 200。

## 14. 结论

**PASS WITH LIMITATIONS**

搜索“截图”返回多个知识包的真实业务原因现在清楚可见；检索标题、实际文件名和真实命中字段已区分；主动提交的成功结果和正常空结果都会在请求完成后定位；长文件名下的操作按钮在桌面和窄屏真实浏览器中保持同一行、同一基线且不溢出。限制仅为禁止真实数据写入所导致的收藏/展开操作未点击，以及范围外的既有窄屏页头溢出。Stage 61 未开始。
