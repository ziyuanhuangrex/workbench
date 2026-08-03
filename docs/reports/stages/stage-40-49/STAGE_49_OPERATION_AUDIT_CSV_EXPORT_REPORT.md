# Stage 49：操作日志筛选结果安全导出闭环报告

## 1. 原始需求

为拥有 `operation-audit:read` 权限的用户提供当前操作日志筛选结果的 CSV 下载。导出必须来自后端完整筛选范围而非前端当前页，限制数据量，防止敏感信息和 CSV 公式注入，并记录一次汇总审计。

## 2. 允许导出字段

CSV 使用固定列顺序：操作时间、action、resourceType、resourceId、result、summary、操作人显示名、操作人用户名、requestId。缺失值输出空单元格，不会输出 `undefined`、`null` 或对象字符串。

## 3. 明确排除字段

不导出 metadata、actorUserId、数据库关联对象、密码、passwordHash、Token、Cookie、Authorization Header、请求体、storageKey、objectKey、文件路径或任何完整异常。CSV 生成器显式选择九个允许字段，而不是序列化日志对象。

## 4. 导出接口与权限

新增 `GET /api/v1/operation-audits/export`。接口沿用全局 AuthenticationGuard，并通过 PermissionGuard 要求 `operation-audit:read`。未认证返回 401，无权限返回 403，未知参数由白名单校验返回 400。接口不接受排序字段、字段列表或 SQL。

响应为 `text/csv; charset=utf-8`，使用安全的 `Content-Disposition` 工具生成附件文件名，并返回 `X-Export-Count`、`X-Export-Truncated` 汇总头。

## 5. 筛选和稳定排序复用方式

导出 DTO 支持列表已有的 `actorUserId`、`action`、`resourceType`、`resourceId`、`result`、`startTime`、`endTime`。Service 的列表与导出共同调用同一个 `buildWhere`，避免筛选语义分叉。导出调用现有 Repository 的 `findMany({ skip: 0, take: 1000 })`，因此继续使用 Stage 48 的 `createdAt DESC, id DESC` 稳定排序。

前端当前提供的 action、resourceType 被原样传入导出请求；页码和 pageSize 不会传入，因此导出不受当前页面限制。

## 6. 导出上限及超限行为

上限固定为 1000 条。后端先按同一筛选计算 total，再最多读取 1000 条，绝不读取全部日志。超过上限时仍返回前 1000 条，在响应头设置 `X-Export-Truncated: true`，并在 CSV 末尾增加“结果已截断，仅导出前 1000 条”说明行。

无结果时后端能够返回仅表头 CSV；当前前端在已加载列表为空时禁用导出按钮，采用一致的无误操作体验。

## 7. CSV 编码与公式注入防护

CSV 使用 UTF-8 BOM 和 CRLF，方便常见表格软件识别中文。每个单元格统一加双引号，内部双引号加倍，因此逗号、引号和换行均能安全保留。单元格去除语义上的前导空白判断后，如以 `= + - @` 开头，会在原内容前增加单引号，防止表格软件执行公式。单元测试覆盖中文、逗号、引号、换行和四类公式前缀。

## 8. 前端下载流程

操作日志工具栏新增“导出当前结果”。点击后调用真实 Blob 下载接口，复用公共 apiClient 的下载、文件名解析和统一错误转换，再复用现有 `downloadBlobResponse` 创建浏览器下载。下载期间按钮显示“正在导出……”并禁用重复点击。

导出成功或失败均不修改页码、action、resourceType 或已打开详情。失败显示真实错误。localStorage 模式仍明确不提供服务器操作审计，不制造 CSV。

## 9. 401、403 和失权处理

Blob 请求继续经过 Stage 45 公共 apiClient：401 触发统一会话失效；403 只抛出真实无权限错误，不清理登录状态。按钮与详情入口共用现有 `canReadDetail`（来源为 `operation-audit:read`）权限状态。用户切换或失权时，导出状态和详情状态都会清理，按钮随权限消失。

## 10. 导出操作审计设计

新增稳定 action `operation-audit:export` 和 resourceType `operation-audit`。Service 先取得导出快照并生成 CSV，随后记录一条 success 汇总，因此该条新日志不会污染本次 CSV。metadata 仅包含非空筛选、exportedCount、totalMatched、truncated，不包含 CSV 或日志 metadata。

审计写入沿用 Stage 40 的尽力写入策略：审计存储失败不会破坏已经成功生成的下载。当前架构无法可靠记录网络中断、浏览器保存失败等下载失败；在查询或 CSV 生成抛错时不会伪造 success，也未新增 failure 日志，以免扩大现有审计一致性架构。

## 11. 修改文件清单

- `backend/src/modules/operation-audit/operation-audit.constants.ts`
- `backend/src/modules/operation-audit/operation-audit.controller.ts`
- `backend/src/modules/operation-audit/operation-audit.service.ts`
- `backend/src/modules/operation-audit/operation-audit.service.spec.ts`
- `backend/test/operation-audit.e2e-spec.ts`
- `src/components/maintenance/OperationAuditPanel.jsx`
- `src/components/maintenance/OperationAuditPanel.test.js`
- `src/repositories/api/apiOperationAuditRepository.js`
- `src/repositories/api/apiOperationAuditRepository.test.js`
- `src/services/operationAuditService.js`
- `src/services/operationAuditService.test.js`
- `src/styles.css`

## 12. 新增文件清单

- `backend/src/modules/operation-audit/dto/operation-audit-filters-query.dto.ts`
- `docs/reports/stages/stage-40-49/STAGE_49_OPERATION_AUDIT_CSV_EXPORT_REPORT.md`

未修改 Prisma schema、migration、seed 或部署文件。

## 13. 所有测试命令及真实结果

### 后端

1. `pnpm exec jest --config jest.config.cjs --runInBand src/modules/operation-audit/operation-audit.service.spec.ts src/modules/operation-audit/operation-audit.repository.spec.ts`
   - 首次因新增测试字符串引号写法错误未编译；修正后通过：2 suites，8 tests。
2. `pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/operation-audit.e2e-spec.ts`
   - 未通过：沙箱禁止 Supertest 监听 `0.0.0.0`，报错 `listen EPERM: operation not permitted`；1 suite、6 tests 未能进入业务断言。
3. `pnpm test --runInBand`
   - 通过：44 suites，381 tests。
4. `pnpm build`
   - 通过。
5. `pnpm typecheck`
   - 通过。
6. `pnpm lint`
   - 通过。

### 前端

1. `node --test src/components/maintenance/OperationAuditPanel.test.js src/repositories/api/apiOperationAuditRepository.test.js src/services/operationAuditService.test.js src/services/apiClient.test.js src/auth/sessionExpiry.test.js`
   - 首次因既有源码文本断言未适配 effect 格式变化，22/23 通过；更新断言后通过：23/23。
2. `pnpm test`
   - 通过：129 tests。
3. `pnpm run build`
   - 通过：Vite 生产构建，119 modules transformed。
4. 前端 lint
   - 未执行：根目录没有 lint 脚本。
5. `git diff --check`
   - 通过，无空白错误。

## 14. 未执行或失败的验证

后端定向 E2E 因沙箱本地端口权限失败，需在用户本机执行：

```bash
cd /Users/huangziyuan/Documents/Codex/2026-07-06/react-vite-demo-1-2-3/backend
pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/operation-audit.e2e-spec.ts
```

浏览器下载及表格软件人工验收尚未执行。

## 15. 浏览器人工验收步骤

1. 不设置筛选，点击“导出当前结果”。
2. 用表格软件打开 CSV，确认中文、九列列名及换行内容正常。
3. 设置操作类型或资源类型筛选，再次导出并确认只含筛选结果。
4. 翻到第二页后导出，确认下载范围不局限于当前 20 条。
5. 确认导出后页码、筛选和已打开详情不变。
6. 查看操作日志，确认出现一条 `operation-audit:export` 汇总日志，且它未出现在刚生成的 CSV 中。
7. 用无权限用户确认入口消失且直接请求返回 403。
8. 制造 401，确认复用 Stage 45 会话失效。
9. 检查 CSV 中不存在 metadata、Token、Cookie、Authorization、存储键或路径。
10. 构造以 `= + - @` 开头的允许摘要字段，确认表格软件不执行公式。

## 16. 已知限制

- 单次最多导出 1000 条，不提供异步、分片或全量导出。
- 当前前端只提供 action 和 resourceType 筛选；后端导出支持其余既有筛选，未在本阶段新增复杂 UI。
- 审计写入是业务成功后的尽力写入，未与导出快照组成数据库事务。
- 浏览器接收或保存文件失败无法由后端准确记录 failure。
- 定向 E2E 与浏览器人工验收仍待本机完成。

## 17. 是否建议进入 Stage 50

代码、定向单元测试、完整后端单元测试、build、typecheck、lint、前端定向与完整测试、前端构建及 diff 检查均通过。但后端导出定向 E2E 因沙箱监听限制尚未完成，浏览器/表格软件人工验收也未执行。在本机补验 E2E 通过前，不建议进入 Stage 50。

**Stage 49未通过，存在阻塞问题。**
