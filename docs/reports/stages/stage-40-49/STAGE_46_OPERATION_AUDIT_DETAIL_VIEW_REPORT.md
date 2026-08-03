# Stage 46 操作日志详情查看闭环报告

## 1. 原始问题

现有资料维护页只能在操作日志列表中看到摘要、时间、操作人和结果，管理用户无法直接查看资源标识、稳定 action、requestId 及 metadata 等现有审计信息。

## 2. 开发前现有日志字段调查

后端列表 `GET /api/v1/operation-audits` 已通过受控 Prisma select 返回：`id`、`actorUserId`、`action`、`resourceType`、`resourceId`、`result`、`summary`、`metadata`、`requestId`、`createdAt`，以及操作人的 `id`、`username`、`displayName`。模型和响应不存在 `entityType`、`entityId`、`before` 或 `after` 独立字段，因此本阶段没有臆造这些字段；资源对象使用现有 `resourceType` 和 `resourceId`，变更信息使用现有 `metadata`。

## 3. 是否新增后端详情接口及理由

未新增后端详情接口。现有列表响应已经包含本阶段详情展示要求所需的全部现有字段，前端直接使用所选列表项即可：

- 避免重复网络请求和快速切换时的请求竞态；
- 重复点击同一条记录不会产生额外请求；
- 关闭弹窗不会重新加载列表或重置筛选、分页；
- 不为形式完整而扩大后端接口面。

因此没有后端代码变更，也不适用详情请求的 loading、404、请求竞态及新增后端 E2E。列表本身的 403、401 和加载错误继续使用现有处理。

## 4. 详情展示字段

详情弹窗展示：操作类型 `action`、操作对象类型 `resourceType`、操作对象 ID `resourceId`、操作人、操作时间、请求标识 `requestId`、操作说明 `summary` 和变更信息 `metadata`。缺失值统一显示 `—`。结构化 metadata 使用缩进 JSON，可换行并在内容过长时滚动，不会输出 `undefined`、`null` 或 `[object Object]`。

弹窗复用资料维护页现有圆角、边框、颜色与文件上传弹窗的遮罩交互风格，支持右上角关闭按钮、底部返回按钮、点击遮罩和 Escape 关闭。长 requestId、resourceId 和普通文本使用任意位置换行，JSON 使用保留格式的换行和内部滚动，避免撑破弹窗。窄屏改为单列。

## 5. 敏感字段处理方式

详情仅使用后端列表已经返回的受控字段，不读取或展示完整请求体、密码、Token、Cookie、Authorization Header 或存储路径。后端写入 metadata 时已有递归敏感键清理规则；后端查询使用显式 Prisma select。本阶段没有绕过或扩展该数据边界，也没有向前端补造未返回字段。

## 6. 权限与 401/403 处理

“查看详情”和详情弹窗均受 `canReadDetail` 控制，该值来自现有 `operation-audit:read` 权限判断。后端现有列表接口继续由 AuthenticationGuard/PermissionGuard 和 `operation-audit:read` 作为最终边界。

- 401：列表请求继续经过 Stage 45 公共 `apiClient`，触发统一会话失效；顶层退出维护页并清空旧日志视图，弹窗随组件卸载关闭。
- 403：继续作为 `ApiForbiddenError` 显示后端真实无权限信息；Stage 45 测试已确认 403 不触发会话清理。
- 无权限用户：看不到操作日志入口；即使直接复用 Panel，`canReadDetail=false` 时也不会渲染详情按钮和详情弹窗。

## 7. 用户切换和失权后的详情清理

OperationAuditPanel 接收当前用户 ID 作为 `sessionIdentity`。用户 ID 变化或 `canReadDetail` 变为 false 时立即清空所选记录。MaintenancePage 原有权限回退还会在权限消失时切回知识包视图，从而卸载操作日志组件，上一用户详情不能继续显示。

## 8. 加载、错误、404 和竞态处理

本实现不请求单条详情：所选列表数据同步打开，不存在详情加载态、详情 404 或异步详情响应覆盖新选择的问题。快速点击两条日志时，React 只保留最新 `selectedItem`；不会产生请求，也不会叠加多个弹窗。列表加载、空状态和错误状态保持原实现。若未来列表不再返回完整字段而新增详情接口，届时必须补充独立 loading、404、Abort/序号竞态保护及对应测试。

## 9. 修改文件清单

- `src/components/maintenance/OperationAuditPanel.jsx`
- `src/components/maintenance/OperationAuditPanel.test.js`
- `src/pages/MaintenancePage.jsx`
- `src/styles.css`

## 10. 新增文件清单

- `src/components/maintenance/OperationAuditDetailDialog.jsx`
- `src/components/maintenance/operationAuditDetailModel.js`
- `src/components/maintenance/operationAuditDetailModel.test.js`
- `docs/reports/stages/stage-40-49/STAGE_46_OPERATION_AUDIT_DETAIL_VIEW_REPORT.md`

工作区中 Stage 39–45 和部署相关的已有修改均已保留，未覆盖或回滚。

## 11. 所有测试命令及真实结果

### 前端定向测试

```bash
node --test src/components/maintenance/OperationAuditPanel.test.js src/components/maintenance/operationAuditDetailModel.test.js src/pages/MaintenancePage.test.js src/auth/sessionExpiry.test.js src/auth/sessionScopedState.test.js src/services/apiClient.test.js
```

结果：通过，20 tests，20 passed，0 failed。覆盖详情入口、基础字段、缺失占位、JSON 格式、长内容样式、关闭方式、列表状态保持、失权/切换用户清理，以及 Stage 45 的 401 去重和非 401 边界。

### 前端完整测试

命令：`pnpm test`

结果：通过，120 tests，120 passed，0 failed，0 skipped。

### 前端生产构建

命令：`pnpm run build`

结果：通过；Vite 8.1.3，118 modules transformed。

### Git 差异检查

命令：`git diff --check`

结果：通过，无空白错误。

项目没有前端 lint 脚本，本阶段未伪造 lint 结果。

## 12. 未执行或失败的验证

- 自动化验证无失败。
- 因未修改后端代码，按范围要求未执行后端单元测试、E2E、build、typecheck 或 lint。
- 未执行浏览器人工交互和视觉验收。
- 详情不发起独立请求，因此详情请求 404、请求 loading、异步请求竞态测试不适用；不存在的日志只能在重新加载列表前仍作为已加载快照查看。

## 13. 人工验收步骤

1. 使用拥有 `operation-audit:read` 的用户进入资料维护页并打开“操作日志”。
2. 设置操作类型和资源类型筛选并切换到非第一页。
3. 点击某条日志的“查看详情”，确认弹窗显示操作类型、资源类型、资源 ID、操作人、时间、requestId、说明和 metadata。
4. 检查缺失字段显示 `—`，结构化 metadata 为缩进 JSON，长 ID/JSON 不撑破弹窗。
5. 分别使用右上角关闭、底部返回、Escape 和点击遮罩关闭。
6. 确认关闭后仍保留原筛选条件、页码和列表数据。
7. 快速点击不同日志，确认始终只有一个弹窗且内容为最后选择的日志。
8. 切换开发用户或移除 `operation-audit:read`，确认详情关闭且操作日志入口消失。
9. 让列表 API 返回 401，确认复用 Stage 45 会话失效提示并退出旧日志视图。
10. 让列表 API 返回 403，确认显示真实无权限提示且不触发会话失效。

## 14. 已知限制

- 详情是当前列表响应的只读快照，不会单独向服务器确认记录是否在打开瞬间仍存在。
- 当前 metadata 仅展示后端已有、已清理的数据；数据库没有独立 before/after 字段时不会展示虚构的变更前后值。
- 浏览器视觉、焦点顺序和实际窄屏体验尚待人工验收。

## 15. 是否建议进入 Stage 47

详情查看、权限可见性、会话失效清理、用户切换清理、可读格式化和列表状态保持已实现并通过自动测试及生产构建。浏览器人工验收尚未执行，是非阻塞项。

**Stage 46 条件通过，仍有非阻塞问题。**
