# Stage 60 元数据关系归属、保存错误与场景工作流检索闭环报告

## 1. Stage 60 目标

修复“新增元数据关系”保存时的笼统 Internal server error，明确关系所属知识包和目标文件，并修复 API 模式下场景工作流“工作产出”筛选使用错误 ID 导致检索失败的问题。

## 2. 实际检查的文件

只检查了元数据关系直接相关的 `PackageFileEditor`、维护控制器、知识包 API repository/service、PackageFile 后端 controller/service/DTO/repository、PackageFile 测试；场景工作流字典、选择器、搜索 service/repository/mapper、Search 后端 DTO/service/repository 及其测试。未扫描部署脚本、Stage 1-59 报告或无关业务模块。

## 3. 元数据关系原始业务语义

Prisma 模型为 `PackageFile`，通过 `knowledgePackageId` 关联 `KnowledgePackage`，通过 `fileAssetId` 关联 `FileAsset`。因此它是“知识包与具体文件资产的关系”，不是独立的知识包元数据，也不是文件版本关系。前端入口位于资料维护页 `PackageFileEditor` 的“新增元数据关系/添加已有文件”流程。

## 4. 元数据关系最终业务语义

关系明确属于当前知识包和选定的 FileAsset。保存 payload 必须使用 `knowledgePackageId` 与 `fileAssetId` 的稳定 UUID；文件版本由 FileAsset 的版本接口另行维护。界面现在同时显示所属知识包名称和目标文件名称/资产 ID，未选择目标文件时 API 模式保存按钮禁用。

## 5. 500 错误根因

只读代码诊断确认：DTO 要求 `knowledgePackageId`、`fileAssetId`、`createdBy`，前端原本虽能组装这些字段，但没有把关系目标作为清晰 UI 上下文，也没有防重复提交；PackageFile service 对竞态下的 Prisma `P2002`/`P2003` 未做业务映射，未知异常会被全局过滤器统一转换为 500 `Internal server error`。

本地环境未连接真实 PostgreSQL，无法复现用户现场的具体数据库异常堆栈，因此不能把某一条现场记录冒充为已复现。修复已覆盖已知约束路径：`P2002` 返回 409 冲突，`P2003` 返回 404 对象不存在；前端对 `INTERNAL_ERROR` 使用关系保存的可理解提示并保留表单内容。

## 6. 原始请求与后端契约差异

前端通过 `POST /api/v1/package-files` 发送 `knowledgePackageId`、`fileAssetId`、`displayName`、`sortOrder`、`isRequired`、`note`、`createdBy`；后端 `CreatePackageFileDto` 要求两个 UUID 和非空 `createdBy`。修复保留稳定 ID，不再依赖显示名称，且在保存前阻止 API 模式空 `fileAssetId`。

## 7. 场景工作流词条结构

API 字典把每个工作产出建模为 `{ id: "businessStageUuid:materialTypeUuid", materialTypeId, workflowStageId, code, name }`。后端 Search DTO 的 `materialTypeId` 只接受材料类型 UUID。此前前端直接把组合 `workflowTaskId` 作为 `materialTypeId` 发送，导致合法筛选触发 400；修复后发送组合 ID 的最后一段材料类型 UUID，并在搜索结果映射中保留组合 ID 供选择器匹配。默认、每个合法词条、切换和清空筛选均继续使用第一页状态。

## 8. 检索失败根因

根因是前端 workflow task 组合 ID 与后端 `materialTypeId` UUID 契约不一致，而不是把中文名称作为 ID。已在 `normalizeSearchQuery` 集中拆分组合 ID；非法 UUID 仍由后端 DTO 返回 400，合法但无数据仍沿用 200 空分页响应。

## 9. 修改文件列表

- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/hooks/useMaintenanceController.js`
- `src/mappers/searchResultMapper.js`
- `src/services/searchService.js`
- `src/services/knowledgePackageService.js`
- `backend/src/modules/package-file/package-file.service.ts`
- `src/components/maintenance/PackageFileEditor.test.js`
- `src/services/searchService.test.js`
- `docs/REPORT_INDEX.md`

## 10. 是否修改 schema/migration

未修改 Prisma schema，未创建 migration，未执行 `migrate dev`、`db push`、`reset`、seed 或任何数据库写操作。

## 11. 前端修复

`PackageFileEditor` 增加关系归属区，显示知识包和目标文件；API 模式没有 FileAsset 时禁用保存；保存过程中显示“保存中...”并锁定按钮；失败时不清空草稿。`useMaintenanceController` 在异步保存期间防重复提交。错误转换不再把后端 `INTERNAL_ERROR` 原样展示为唯一的 Internal server error。

## 12. 后端修复

`PackageFileService.create` 保留知识包、FileAsset 存在性和重复关系校验，并将 Prisma `P2002` 映射为 409 冲突、`P2003` 映射为 404 对象不存在，避免已知约束异常落成未处理 500。没有修改无关 API 或关系模型。

## 13. 新增或修改的测试

- 前端 PackageFileEditor 源码契约测试：关系归属、目标文件、保存 loading 和空目标禁用。
- 前端 SearchService 测试：组合 workflow task ID 拆分为 material type UUID。
- 原有 PackageFile service/e2e 覆盖有效保存、缺少对象、重复关系、重新读取和版本操作。
- 原有 Search service/e2e 覆盖无筛选、维度筛选、空结果、分页和非法 UUID。

## 14. 实际执行的命令

```bash
cd /Users/huangziyuan/Documents/Codex/2026-07-06/react-vite-demo-1-2-3
pnpm test -- --runInBand
pnpm run build

cd backend
pnpm test -- --runInBand package-file.service.spec.ts search.service.spec.ts
pnpm test:e2e -- --runInBand package-file.e2e-spec.ts search.e2e-spec.ts
pnpm typecheck
pnpm build
pnpm lint

cd ..
git diff --check
```

## 15. 每条命令的真实结果

- 前端 `pnpm test -- --runInBand`：137 passed，0 failed。
- 前端 `pnpm run build`：Vite build 成功。
- 后端 PackageFile/Search 定向单元测试：27 passed，0 failed。
- 后端 `pnpm typecheck`：退出 0。
- 后端 `pnpm build`：Nest build 成功。
- 后端 `pnpm lint`：退出 0。
- `git diff --check`：通过。
- 后端定向 E2E：首次在沙箱中因 `localhost:5432` 不可达而失败；随后用户 Mac 普通终端执行成功，2 个测试套件、10 个测试全部通过，退出码 0。
- Mac 本地只读运行检查：`pg_isready` 接受连接，Homebrew `postgresql@17` active，26 个 migration up to date；backend health/readiness、`auth/me` 和前端首页均返回 200。
- 真实 API 库存统计：knowledge packages=0，FileAsset=9，business scenes=3，business stages=3，products=5，material types=6。

## 16. API 验证结果

本地 PostgreSQL 已可用且 migration 正常；但业务数据库没有任何现有 KnowledgePackage，无法按要求选择已有知识包并创建关系。未执行 seed、临时创建业务基线或写入关系，因此真实新增/重读 API 和基于数据的浏览器验收仍未完成。Search E2E 已通过，但逐个合法词条的真实 HTTP 验证仍受空知识包数据限制。

## 17. 浏览器人工验收结果

未执行浏览器人工验收。待人工确认：打开资料维护页能看到知识包和目标文件归属；选择当前知识包内 FileAsset 后保存成功；刷新后关系仍存在；切换所有合法工作产出词条、清空筛选和无结果场景均显示正确结果/空状态而非失败。

## 18. 未执行事项

未连接生产 Ubuntu，未修改 current、systemd、Nginx 或真实环境文件，未执行 release/rollback、Docker、Prisma 破坏性命令、seed、Git commit 或 push。未执行真实浏览器和 API 人工验收。

## 19. 已知风险

1. 现场 500 的具体数据库异常仍未在真实业务数据上复现；本次按代码可确认的 Prisma 约束路径加固。
2. 本地数据库缺少现有 KnowledgePackage，阻断真实关系保存和浏览器持久化验收。
3. `PackageFile` 允许同一 FileAsset 被多个知识包引用，是否允许共享由现有模型语义决定；本阶段未改变该业务规则。

## 20. 结论

**PASS WITH LIMITATIONS**

前后端契约修复、定向单元测试、E2E、类型检查、构建和 lint 已通过；真实关系 API 与浏览器验收因本地数据库没有现有 KnowledgePackage 而未完成。Stage 60 仍为 PASS WITH LIMITATIONS，不应部署到 Ubuntu。
