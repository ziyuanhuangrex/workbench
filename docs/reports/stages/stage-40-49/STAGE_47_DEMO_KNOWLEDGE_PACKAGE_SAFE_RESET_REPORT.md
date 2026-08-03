# Stage 47 演示知识包安全恢复与重置闭环报告

## 1. 原始问题

在 API 数据模式下删除全部预定义演示知识包后，资料维护页点击“重置演示数据”不会恢复被软删除记录。Stage 46 浏览器验收确认了该缺陷。

## 2. 根因

旧调用路径无论数据源都调用 `documentService.resetKnowledgePacks()`。API KnowledgePackage Repository 的 `reset()` 只是同步返回空数组，没有后端请求；随后 `main.jsx` 又从同一 API Repository 的同步 `getKnowledgePackages()` 路径读取空数组。因此按钮只改变了前端内存列表，既没有清除 PostgreSQL 中演示包的 `deletedAt`，也没有恢复关联。localStorage 的 reset 则会直接用本地种子覆盖浏览器数据，两种模式语义此前被错误混用。

## 3. 前端旧重置按钮的实际调用路径

`MaintenanceHero → useMaintenanceController.handleResetDemoData → onResetKnowledgePacks → main.jsx → documentService.resetKnowledgePacks → knowledgePackageService.resetKnowledgePackages → repository.reset()`。API Repository 的末端实现原为 `return []`，这是问题的直接原因。

## 4. 演示知识包的稳定识别方式

恢复逻辑复用 `backend/prisma/seed.ts` 中唯一的 `BUSINESS_DEMO_*` 确定性定义。知识包按固定且唯一的 `code` 精确识别；场景、阶段、产品、材料类型同样按固定 code；文件资产按固定 storageKey；文件版本按 `(fileAssetId, versionNumber)`；PackageFile 按固定演示包与文件资产关系识别。没有使用名称模糊匹配，也不接收前端提交的目标 ID 列表。

## 5. 软删除恢复策略

新增 `POST /api/v1/demo-data/knowledge-packages/reset`，调用现有 `seedBusinessDemoData`。固定演示记录存在且 `deletedAt` 非空时，更新原记录并清除 `deletedAt`、恢复 ACTIVE/启用及种子字段、递增版本；仍有效时计为 existing；完全缺失时创建。知识包唯一 code 保证软删除记录被原地恢复而不是复制。

## 6. 关联恢复策略

同一确定性 seed 流程先恢复或补建所需 BusinessScene、BusinessStage、Product、MaterialType，再恢复知识包；随后恢复演示 FileAsset 元数据、FileVersion 元数据和 PackageFile 关联。PackageFile 会优先恢复最近的软删除关系；已有有效关系不重复创建。演示文件仅保持既有 seed 的元数据/存储键语义，不补造真实二进制内容。

## 7. 非演示数据保护方式

所有查询范围均来自后端编译期固定 `BUSINESS_DEMO_*` 定义。普通知识包即使同名，只要不占用固定演示 code 就不会被读取或修改；用户数据不会被删除、覆盖或从前端列表中过滤。接口无请求 body，不允许扩大恢复范围。

## 8. 幂等与事务设计

`seedBusinessDemoData` 使用 Prisma transaction 包裹基础对象、知识包、文件元数据和 PackageFile 的全部恢复步骤；关键步骤失败会整体回滚。所有 upsert helper 均区分 existing/created/restored，连续调用时有效记录和关系返回 existing，不创建重复知识包、文件版本或 PackageFile。

当前汇总操作审计在业务恢复事务成功后写入，沿用 Stage 40 的尽力写入策略；恢复失败不会写 success。审计与业务恢复不共用同一事务，这是已有审计机制的一致性限制。

## 9. 权限保护

接口经全局 AuthenticationGuard 和 PermissionGuard 保护，并同时要求 `knowledge-package:update` 与 `knowledge-package:delete`。未认证为 401，权限组合不足为 403。前端按钮可见性不是安全边界。未新增权限结构或 migration。

## 10. 操作日志设计

成功后只写一条汇总日志：

- action：`knowledge-package:demo-reset`
- resourceType：`knowledge-package`
- resourceId：`business-demo-knowledge-packages`
- result：success（由现有 `recordSuccess` 生成）
- metadata：restored/created/existing、关系恢复/创建、演示包总数
- actor/requestId：来自当前认证用户和请求上下文

metadata 只含数字汇总，仍经过现有递归敏感字段清理，不含密码、Token、Cookie、请求体或存储路径。

## 11. API 请求和响应示例

```http
POST /api/v1/demo-data/knowledge-packages/reset
x-dev-user: dev-system-admin
```

无请求体。统一响应的 data 示例：

```json
{
  "restoredCount": 2,
  "createdCount": 0,
  "existingCount": 4,
  "relationRestoredCount": 2,
  "relationCreatedCount": 0,
  "totalDemoPackageCount": 6
}
```

## 12. 修改文件清单

- `backend/prisma/seed.ts`：导出演示 seed 汇总类型，继续作为唯一确定性恢复定义。
- `backend/src/app.module.ts`
- `backend/src/modules/operation-audit/operation-audit.constants.ts`
- `src/repositories/api/apiKnowledgePackageRepository.js`
- `src/repositories/api/apiKnowledgePackageRepository.test.js`
- `src/hooks/useMaintenanceController.js`
- `src/hooks/useMaintenanceController.test.js`
- `src/components/maintenance/MaintenanceHero.jsx`
- `src/pages/MaintenancePage.jsx`
- `src/main.jsx`

## 13. 新增文件清单

- `backend/src/modules/demo-data/demo-data.module.ts`
- `backend/src/modules/demo-data/demo-data.controller.ts`
- `backend/src/modules/demo-data/demo-data.service.ts`
- `backend/src/modules/demo-data/demo-data.repository.ts`
- `backend/src/modules/demo-data/demo-data.service.spec.ts`
- `backend/test/demo-data-reset.e2e-spec.ts`
- `docs/reports/stages/stage-40-49/STAGE_47_DEMO_KNOWLEDGE_PACKAGE_SAFE_RESET_REPORT.md`

## 14. 数据库状态

开始前执行 `cd backend && pnpm prisma migrate status`。Codex 环境指向 `localhost:5432`，结果为 `Schema engine error`，无法连接用户本机 PostgreSQL。本阶段未执行 reset、db push、seed 或任何 migration，且没有修改 Prisma schema/migration。真实数据库恢复、幂等、软删除字段及检索验证因此待用户本机补验。

## 15. 所有测试命令及真实结果

### 后端定向单元测试

`pnpm exec jest --config jest.config.cjs --runInBand src/modules/demo-data/demo-data.service.spec.ts`

结果：通过，1 suite、2 tests。覆盖汇总映射、单条审计调用以及事务恢复失败时不写 success。

### 后端定向 E2E

`pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/demo-data-reset.e2e-spec.ts`

结果：未通过，沙箱禁止 Supertest 监听 `0.0.0.0`，报 `listen EPERM: operation not permitted`。路由成功注册，但 2 个 HTTP 断言无法在沙箱发出；不得记录为通过。

### 后端完整单元测试与静态验证

- `pnpm test`：通过，43 suites、377 tests。
- `pnpm build`：通过。
- `pnpm typecheck`：通过。
- `pnpm lint`：通过。

### 前端定向测试

`node --test src/repositories/api/apiKnowledgePackageRepository.test.js src/hooks/useMaintenanceController.test.js src/services/apiClient.test.js`

首次因新增测试的正则转义写法失败，修正测试后已由完整测试覆盖并通过。

### 前端完整验证

- `pnpm test`：通过，122 tests，122 passed，0 failed。
- `pnpm run build`：通过；Vite 8.1.3，118 modules transformed。
- `git diff --check`：通过，无空白错误。

前端无 lint 脚本。

## 16. 未执行或失败的验证

以下依赖真实 PostgreSQL 或可监听 HTTP socket，Codex 沙箱未能完成：

- Prisma migration status（Schema engine error）。
- Stage 47 定向 E2E（listen EPERM）。
- 真实数据库软删除恢复、关联恢复、连续两次幂等、普通/同名非演示数据不变、列表与搜索可见性、事务故障回滚。
- 浏览器人工验收。

用户本机补验命令：

```bash
cd /Users/huangziyuan/Documents/Codex/2026-07-06/react-vite-demo-1-2-3/backend
pnpm prisma migrate status
pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/demo-data-reset.e2e-spec.ts
pnpm test:e2e
```

其中当前新增 E2E 使用 mock repository 验证 HTTP 认证/权限/汇总契约；真实数据库验收需按下节人工场景执行。

## 17. 人工验收步骤

1. 记录当前用户自行创建知识包的 ID、code 和内容。
2. 删除全部预定义演示知识包。
3. 确认普通知识包未删除。
4. 点击“重置演示数据”，确认文案说明只恢复预定义演示包且不删除用户数据。
5. 确认按钮加载期间不可重复点击，完成后显示真实 restored/created/existing 汇总。
6. 确认全部预定义演示知识包重新出现，`deletedAt` 已清空并为有效状态。
7. 确认用户自行创建知识包仍存在且内容不变；同名但不同 code 的普通数据不变。
8. 搜索恢复后的演示知识包，确认可正常检索和查看必要关联。
9. 再执行一次重置，确认知识包和 PackageFile 数量不增加，汇总转为 existing。
10. 查看操作日志，确认只有一条 `knowledge-package:demo-reset` 汇总日志且 metadata 无敏感信息。
11. 切换缺少 update/delete 任一权限的用户，确认接口返回 403。
12. 制造 401，确认复用 Stage 45 会话失效处理。

## 18. 已知限制

- Codex 无法连接用户本机 PostgreSQL，数据库级验收仍是阻塞项。
- Stage 40 的操作审计为业务成功后尽力写入，未与演示数据恢复事务共用事务；极端情况下审计写入失败不会回滚已经成功的恢复。
- 演示 FileAsset/FileVersion 恢复元数据，不生成或恢复真实文件二进制。
- localStorage 模式保留原有本地重置语义；其本地 reset 会恢复默认演示集合，与 API 模式的“只触碰固定服务器演示记录”实现不同。

## 19. 是否建议进入 Stage 48

代码、单元测试、前端测试、构建、类型检查和 lint 已完成，但真实 PostgreSQL 恢复/幂等/非演示保护验证及 HTTP E2E 尚未通过当前环境验证。

**Stage 47 未通过，存在阻塞问题。**
