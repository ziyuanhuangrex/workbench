# Stage 48：操作日志分页、排序与筛选一致性加固报告

## 1. 原始现象

人工验收连续产生多条操作日志后，最新日志集中出现在第一页。该表现本身符合“最新优先”，但原实现需要验证数据超过一页后的翻页、去重、完整性、筛选分页和请求竞态。

## 2. 是否确认存在真实分页 Bug

未确认 `skip`、`take`、页码计算或第二页读取存在确定性错误：现有实现使用 `(page - 1) * pageSize`、`take = pageSize`，列表与总数也共享同一个筛选对象。

确认存在一个真实的分页稳定性缺口：后端原来只按 `createdAt DESC` 排序。当多条日志时间相同时，数据库可用不确定顺序返回它们，跨页查询可能出现重复或遗漏。现已增加稳定的第二排序字段。前端另有两项一致性风险：切换筛选时旧列表会留在加载界面中，以及快速切换筛选时缺少显式的最新请求序号保护；两项均已加固。

## 3. 修改前的 page、pageSize 和排序规则

- 默认 `page`：1。
- 默认 `pageSize`：20。
- 最大 `pageSize`：100。
- 非整数、小于 1 或超过上限的值由全局 DTO 校验返回 400。
- 修改前排序：仅 `createdAt DESC`。
- 返回结构：`{ items, pagination: { page, pageSize, total, totalPages } }`。

## 4. 后端稳定排序方案

Repository 现在使用：

```text
createdAt DESC
id DESC
```

第一排序保持最新日志在第一页；相同 `createdAt` 时使用唯一 ID 形成确定性顺序。新增 Repository 单元测试精确断言 `where`、`skip`、`take` 和双字段 `orderBy`。Service 测试覆盖两页无重复、合并无遗漏、筛选总数及越界页元数据。定向 E2E 用相同时间的三条日志验证第一页、第二页及越界页。

## 5. count 与列表筛选一致性

Service 继续只构造一次 Prisma `where`，并把同一个对象分别交给 `count` 和 `findMany`。现有筛选保持不变：`actorUserId`、`action`、`resourceType`、`resourceId`、`result`、`startTime`、`endTime`。未新增关键词或复杂搜索。

测试确认：筛选后的 `total` 与分页记录一致；超过总页数时返回空 `items`，同时保留准确的 `page`、`pageSize`、`total` 和 `totalPages`。

## 6. 前端翻页参数和状态处理

前端每次请求发送 `page`、固定 `pageSize=20`、当前 `action` 和 `resourceType`；空筛选不会进入查询字符串。下一页会发送递增的真实 `page`，上一页恢复前一页请求。

分页区现在显示“第 N 页 / 共 M 页”。加载中、第一页、最后一页或无数据时，对应按钮按状态禁用。进入新请求时立即清空旧 `items`，因此无结果和快速切换期间不会继续展示上一页数据。打开或关闭 Stage 46 详情只改变详情选择，不改变页码或筛选。

## 7. 筛选变化后的页码处理

操作类型或资源类型任一变化时仍显式执行 `setPage(1)`。清除筛选会请求不带空筛选参数的完整列表第一页。加载和无结果状态均使用空 `items`，不会保留上一筛选结果。操作类型选项同步加入 Stage 47 已存在的 `knowledge-package:demo-reset`。

## 8. 请求竞态处理

`OperationAuditPanel` 使用递增的 `requestSequence`。每个请求捕获自己的序号，只有仍为最新序号的请求才能写入成功或失败状态；effect 清理时还会使当前序号失效。因此快速切换页码或筛选时，旧响应不能覆盖新响应。

## 9. 权限、401 和 403 处理

本阶段未修改认证或权限逻辑。后端列表接口继续由现有 AuthenticationGuard、PermissionGuard 和 `operation-audit:read` 保护。前端请求继续通过 Stage 45 公共 API client：401 触发统一会话失效清理；403 保持真实无权限错误且不会清除会话。定向前端测试包含既有的并发 401 去重及 403 非会话失效断言。

## 10. 修改文件清单

- `backend/src/modules/operation-audit/operation-audit.repository.ts`
- `backend/src/modules/operation-audit/operation-audit.service.spec.ts`
- `backend/test/operation-audit.e2e-spec.ts`
- `src/components/maintenance/OperationAuditPanel.jsx`
- `src/components/maintenance/OperationAuditPanel.test.js`
- `src/repositories/api/apiOperationAuditRepository.test.js`

## 11. 新增文件清单

- `backend/src/modules/operation-audit/operation-audit.repository.spec.ts`
- `src/components/maintenance/operationAuditPaginationModel.js`
- `src/components/maintenance/operationAuditPaginationModel.test.js`
- `docs/reports/stages/stage-40-49/STAGE_48_OPERATION_AUDIT_PAGINATION_HARDENING_REPORT.md`

未修改 Prisma schema、migration、seed、Docker 或部署文件。

## 12. 所有测试命令和真实结果

### 后端

1. `pnpm exec jest --config jest.config.cjs --runInBand src/modules/operation-audit/operation-audit.repository.spec.ts src/modules/operation-audit/operation-audit.service.spec.ts`
   - 通过：2 suites，6 tests。
2. `pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/operation-audit.e2e-spec.ts`
   - 未通过：沙箱禁止 Supertest 监听 `0.0.0.0`，报错 `listen EPERM: operation not permitted`；1 suite、4 tests 因运行环境端口限制失败，不是业务断言失败。
3. `pnpm test -- --runInBand`
   - 未通过：多余的参数分隔符使 Jest 把 `--runInBand` 当成测试路径，显示 `No tests found`。随后使用正确命令补验。
4. `pnpm test --runInBand`
   - 通过：44 suites，379 tests。
5. `pnpm build`
   - 通过。
6. `pnpm typecheck`
   - 通过。
7. `pnpm lint`
   - 通过。

### 前端

1. `node --test src/components/maintenance/OperationAuditPanel.test.js src/components/maintenance/operationAuditPaginationModel.test.js src/repositories/api/apiOperationAuditRepository.test.js src/services/operationAuditService.test.js src/services/apiClient.test.js src/auth/sessionExpiry.test.js`
   - 首次执行发现新增测试中的字符串匹配写法错误：21/22 通过；修正测试后复跑为 22/22 通过。
2. `pnpm test`
   - 通过：126 tests。
3. `pnpm run build`
   - 通过：Vite 生产构建完成，119 modules transformed。
4. 前端 lint
   - 未执行：根目录 `package.json` 没有 lint 脚本。
5. `git diff --check`
   - 通过，无空白错误。

## 13. 未执行或失败的验证

沙箱无法执行后端定向 E2E，因为 Supertest 需要监听本地端口，而当前环境返回 `listen EPERM: operation not permitted`。需要在允许本地监听的用户环境补验：

```bash
cd /Users/huangziyuan/Documents/Codex/2026-07-06/react-vite-demo-1-2-3/backend
pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/operation-audit.e2e-spec.ts
```

浏览器人工验收尚未执行。

## 14. 浏览器人工验收步骤

1. 使用具备 `operation-audit:read` 的用户进入资料维护页并打开操作日志。
2. 连续产生超过 20 条日志，确认第一页为最新日志。
3. 记录第一页所有日志 ID 或可辨识内容，点击下一页，确认第二页有剩余数据且无第一页重复项。
4. 返回上一页，确认恢复第一页内容。
5. 在第一页与最后一页确认上一页/下一页按钮状态正确；无数据时确认两者不可误操作。
6. 切换操作类型和资源类型，确认页码立即回到第 1 页。
7. 先翻至第二页再清除筛选，确认恢复完整列表第一页且不残留旧记录。
8. 快速连续切换两个筛选，确认较慢的旧请求不会覆盖最后一次选择。
9. 打开并关闭一条日志详情，确认页码、筛选和列表保持不变。
10. 新增一条日志后手动重新进入或刷新列表，确认其按稳定倒序出现在第一页。
11. 制造 401，确认复用 Stage 45 会话失效；制造 403，确认显示无权限且不会退出登录。

## 15. 已知限制

- 本阶段仍采用 offset pagination。用户翻页期间若持续插入新日志，后续页面相对偏移可能变化；稳定双字段排序解决相同时间的非确定顺序，但不等同于快照分页或 cursor pagination。该限制符合本阶段不开发实时推送和大范围架构重构的范围。
- 前端只暴露现有的操作类型和资源类型筛选；后端其余现有筛选未新增 UI。
- 沙箱端口限制导致定向 E2E 尚需用户本机补验。
- 浏览器人工验收尚未执行。

## 16. 是否建议进入 Stage 49

代码、后端单元测试、完整后端单元测试、构建、类型检查、lint、前端定向测试、完整前端测试、前端构建和 diff 检查均已通过。但强制的后端定向 E2E 因沙箱端口限制未完成，且浏览器人工验收尚未执行。在本机补验 E2E 通过前，不建议进入 Stage 49。

**Stage 48未通过，存在阻塞问题。**
