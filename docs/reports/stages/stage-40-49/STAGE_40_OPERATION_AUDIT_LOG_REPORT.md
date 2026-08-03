# Stage 40 核心操作审计日志报告

## 1. Stage 目标

为企业知识工作台补齐修改类核心操作的持久化审计、管理员分页筛选查询、权限保护和资料维护页最小查看入口，同时不重复记录下载/预览，不改造 FileAccessLog。

## 2. 开发前状态

定向检查未发现已有 OperationLog、AuditLog 或等价模块，因此按现有 Controller → Service → Repository → Prisma 架构新增模块。Stage 39 工作区修改和既有删除状态均保留。用户在真实 PostgreSQL 环境提供的开发前基线为 `Database schema is up to date!`。

## 3. 数据模型

新增 `OperationAudit`：`id`、`actorUserId`、`action`、`resourceType`、`resourceId`、`result`、`summary`、`metadata`、`requestId`、`createdAt` 和 `actorUser`。索引覆盖 createdAt、actor+createdAt、action+createdAt、resourceType+resourceId、result+createdAt。

`actorUserId` 可空，外键使用 `ON DELETE SET NULL`，保证用户删除后历史审计仍保留；查询响应在用户已删除时保留日志并显示空 actor。

## 4. Migration

新增 `20260721170000_add_operation_audit_log/migration.sql`，只创建新表、外键和索引；未修改历史 migration，未执行 reset/db push/清库。用户已在本机真实 PostgreSQL 环境成功应用该 migration；当前共 26 个 migration，均已成功应用。

## 5. Action 和 resourceType 设计

Action 为稳定代码：`knowledge-package:create/update/delete`、`package-file:bind/unbind`、`file-version:set-current/upload`。资源类型白名单为 `knowledge-package`、`package-file`、`file-asset`、`file-version`；结果白名单为 `success`、`failure`。

## 6. 敏感字段清理

metadata 写入前递归清理 password/passwordHash、Authorization、token、cookie、storageKey、objectKey、文件路径、完整 body、error 和 stack 等键。summary 截断至 500 字符，requestId 截断至 128 字符。响应只选择操作人的 id、username、displayName，不选择密码或认证字段。

## 7. 后端模块

新增 `backend/src/modules/operation-audit/`，包含 module、controller、service、repository、常量、查询 DTO 和单元测试。没有创建审计日志的 HTTP 接口，写入仅由后端业务服务触发。

## 8. 权限设计

新增 `operation-audit:read`，进入统一权限目录和 seed 使用的权限定义。系统管理员通过现有 `ALL_PERMISSION_CODES` 获得该权限，普通员工不会自动获得。GET 查询由 `RequirePermissions`/PermissionGuard 强制保护；前端隐藏仅是辅助，不能替代后端鉴权。

## 9. 接入的业务操作

已接入知识包创建、更新、删除；文件绑定、解绑；设置历史文件版本为当前版本；对已有 FileAsset 完成新版本上传。actor 始终来自 `currentUser.id`，requestId 来自服务端请求上下文。列表、搜索、详情、登录、Favorite、RecentUsage、下载和预览均未接入。

## 10. 成功和失败日志策略

success 只在业务操作成功返回后写入，业务异常路径不会写 success。服务提供安全的 failure 写入能力，metadata 不接收原始异常；本阶段未对所有未知基础设施异常做宽泛失败日志，以避免泄露原始错误。审计写入失败会记录固定内部错误信息，不覆盖已经成功的业务结果或原始业务异常。

## 11. 一致性策略

现有四个业务模块事务边界不统一，本阶段采用最小安全的“业务成功后尽力写审计”方案，没有进行跨模块事务重构。限制是业务提交成功后若审计数据库写入单独失败，可能缺失一条审计；不会产生业务失败却记录 success，也不会因审计失败把业务成功改成失败。

## 12. 查询 API

`GET /api/v1/operation-audits` 支持 page、pageSize（上限 100）、actorUserId、action、resourceType、resourceId、result、startTime、endTime。UUID、ISO 时间、枚举和分页参数严格校验，非白名单参数由全局 ValidationPipe 返回 400；默认 createdAt 倒序并返回统一分页结构。

## 13. 前端操作日志入口

资料维护列表页增加“操作日志”视图，支持 action/resourceType 筛选、分页、操作时间、操作人、说明和成功/失败状态，并提供加载、空数据和真实错误状态。API 失败时不生成假数据。

## 14. API 和 localStorage 模式差异

API 模式调用真实 `/operation-audits`。localStorage 模式明确显示“本地模式不提供服务器操作审计”。当前 `/auth/me` 契约不暴露权限集合，因此前端最小入口以 `currentUser.isSystem` 提示系统管理员；后端 PermissionGuard 才是最终权限边界。

## 15. 后端单元测试

`pnpm test`：42/42 suites、373/373 tests 通过。新增覆盖可信 actor、成功写入、递归敏感字段清理、分页筛选、非法 page/pageSize/UUID/action/time、默认查询委托和权限元数据。业务服务现有测试继续验证异常路径；审计 success 调用位于真正成功之后。

## 16. 后端 E2E

新增 `operation-audit.e2e-spec.ts`，覆盖管理员查询、普通用户 403、未登录 401、action/resourceType、分页、非法参数 400 和响应敏感字段检查。Codex 沙箱此前因网络监听和 localhost PostgreSQL 隔离无法完成 E2E；用户已在本机真实 PostgreSQL 环境运行 `pnpm test:e2e`，完整后端 E2E 全部通过。

## 17. 前端测试

`pnpm test`：96/96 通过。覆盖真实 API 路径和查询参数、分页/筛选 UI、加载/成功/空/失败状态、无系统管理员身份隐藏入口、API 不使用假数据和 localStorage 不支持提示。

## 18. Build、typecheck 和 lint

Codex 环境通过：后端 `pnpm build`、`pnpm typecheck`、`pnpm lint`；前端 `pnpm run build`。`git diff --check` 通过。

## 19. Prisma migration status

`pnpm prisma format` 和 `pnpm db:generate` 通过。用户在本机真实 PostgreSQL 环境运行 `pnpm prisma migrate status`，结果为 `Database schema is up to date!`；Stage 40 migration 已应用，数据库 Schema 与 26 个 migration 保持同步。Codex 环境此前的 `Schema engine error` 仅由无法访问用户本机 localhost PostgreSQL 导致，不影响本机最终验证结论。

## 20. 新增文件

- Stage 40 migration
- operation-audit 后端模块、DTO、单元测试
- operation-audit E2E
- 前端 API repository、service、OperationAuditPanel 及测试
- 本报告

## 21. 修改文件

- Prisma schema、权限目录、AppModule、权限元数据测试
- KnowledgePackage、PackageFile、FileVersion、FileUpload 的 controller/service/module
- MaintenancePage、styles.css

未恢复或覆盖与 Stage 40 无关的 Stage 39 修改。

## 22. Schema、migration 和 seed 状态

Schema 已格式化且 Prisma Client 已生成。Stage 40 migration 已在用户本机成功应用，26 个 migration 全部成功应用。用户执行 `pnpm db:seed` 成功，`operation-audit:read` 权限已同步，系统管理员角色通过现有 `ALL_PERMISSION_CODES` 获得该权限。

## 23. 人工验收步骤

1. 以系统管理员进入资料维护，确认“操作日志”入口可见；普通员工不可见且直接请求 API 返回 403。
2. 依次创建/更新/删除测试知识包，绑定/解绑测试文件，设置当前版本，上传已有文件新版本。
3. 查询日志并核对 actor、action、资源、result、时间、requestId 和摘要。
4. 验证 action/resourceType 筛选及翻页。
5. 检查响应和数据库 metadata 不含密码、token、cookie、storageKey、objectKey、路径、请求体或异常栈。
6. 确认预览/下载仍仅由既有 FileAccessLog 负责。

## 24. 尚未执行的人工验证

浏览器人工验收尚未执行。真实 PostgreSQL migration、migration status、seed 和完整后端 E2E 已由用户在本机完成并通过；浏览器人工验收作为非阻塞后续项保留。

## 25. 已知限制

- 审计采用业务成功后尽力写入，不是所有业务与审计共用一个数据库事务。
- 前端当前用户契约不返回权限集合，入口以 isSystem 最小提示；具备自定义 `operation-audit:read` 的非系统角色仍可调用后端 API，但前端入口暂不显示。
- 当前只记录规定的修改类操作，不支持导出、删除、修改、归档、统计或告警。
- 浏览器人工验收尚未执行。

以上均记录为非阻塞限制。

## 26. 是否建议进入 Stage 41

建议进入 Stage 41。Stage 40 代码与非数据库验证通过；用户本机真实 PostgreSQL migration、migration status、seed 权限同步和完整后端 E2E 均已通过。浏览器人工验收以及既有一致性和前端入口限制作为非阻塞项保留。

**Stage 40验收通过，可以进入Stage 41。**
