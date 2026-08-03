# Stage 44 前端真实权限可见性闭环报告

## 1. Stage 目标

让资料维护页“操作日志”入口与后端 `operation-audit:read` 有效权限一致：`/auth/me` 返回当前用户权限代码，前端统一解析与判断，用户切换或权限消失时安全回到知识包页，同时保留 PermissionGuard 作为最终安全边界。

## 2. 原始问题

Stage 40 后端查询接口已由 PermissionGuard 保护，但前端入口使用 `currentUser.isSystem`。因此拥有审计读取权限的非系统自定义角色看不到入口，而 `isSystem=true` 也可能在没有真实有效权限时错误显示入口。

## 3. `/auth/me` 旧契约

旧 CurrentUser 只返回 id、外部标识、用户名、显示名、部门、用户类型、状态、`isSystem` 和认证来源；不返回有效权限集合。接口已要求认证，禁用/锁定用户返回 403，未认证返回 401。

## 4. `permissionCodes` 新契约

CurrentUser 新增稳定字段 `permissionCodes: string[]`。它只描述请求当前用户的有效权限，不接受 query/body userId，不返回角色关联记录、passwordHash、token、cookie 或认证凭据。无权限为 `[]`，系统管理员也返回后端实际计算结果，不由前端假设全权。

## 5. 后端权限来源

AuthService 注入并复用既有 `EffectivePermissionService.getEffectivePermissions(currentUser.id)`，没有创建第二套权限算法。该服务通过现有 repository 过滤当前有效 UserRole、未过期授权、未删除且启用的 Role、RolePermission 和 Permission；PermissionGuard 继续调用同一服务完成接口授权。

## 6. 去重和空数组处理

EffectivePermissionService 原本返回 Set，已覆盖跨角色去重、空权限和空白 code 过滤。AuthService 将 Set 排序后转换为数组，保证稳定响应；无权限自然得到空数组。对应单元测试验证权限来源、去重结果、空集合及敏感字段缺失。

## 7. 前端 CurrentUser 适配

`normalizeCurrentUser` 接收 `permissionCodes`，只保留 trim 后的非空字符串并去重；缺失、非数组或只含非法值时返回 `[]`。切换用户前 AuthProvider 立即进入 loading 并将 currentUser 置 null，请求成功替换整个用户对象，请求失败继续保持 null，因此不会沿用前一用户权限。localStorage 演示用户显式使用空权限数组。

## 8. `hasPermission` 工具

新增 `src/auth/permissions.js`，集中提供权限常量、`hasPermission` 和失权视图回退。缺少用户/代码、permissionCodes 非数组时均为 false；没有 `isSystem` 无条件绕过。纯函数测试覆盖有权限、无权限、只有 isSystem、非法集合和参数缺失。

## 9. OperationAudit 入口修改

MaintenancePage 使用 `hasPermission(currentUser, 'operation-audit:read')` 控制 tab 容器、操作日志按钮和面板渲染。非系统自定义审计角色可以看到入口；只有 `isSystem=true` 但权限集合不含该 code 时不能看到。Stage 42 的 tab class 和对齐样式未修改。

## 10. 用户切换和退出处理

当 currentUser 被替换、置 null 或权限集合移除，effect 使用统一 `resolveAuthorizedView` 将正在查看的 audits 视图切回 packages。AuthProvider 原有切换流程在请求前清空用户，请求错误也清空用户；本地退出/未认证状态同样无法保留审计入口。测试覆盖用户切换、null 用户和失权回退。

## 11. 后端安全边界

前端权限只控制 UI 提示。OperationAuditController 的 PermissionGuard 和 `operation-audit:read` metadata 未改变，无权限直接请求仍应返回 403，未认证为 401。`/auth/me` 只使用 AuthenticationGuard 注入的 currentUser.id 计算权限，不能请求其他用户。禁用/锁定用户在权限计算前已被拒绝。

## 12. 保留的 `isSystem` 用途

`isSystem` 继续保留在后端/前端 CurrentUser 契约和本地演示用户模型中，供身份信息和未来合法业务语义使用；本 Stage 不删除字段。它不再参与操作日志入口授权。

## 13. 未处理的其他 `isSystem` 位置

定向搜索前端生产代码后，只剩 CurrentUser mapper/JSDoc 和 localStorage 演示身份默认值，没有其他按钮或页面用 `isSystem` 做可见性判断。因此没有需要顺手迁移的非 OperationAudit 入口。后端角色矩阵中的 `isSystem` 属于既有身份/种子语义，未修改。

## 14. 后端测试

`pnpm test`：42/42 suites、375/375 tests 通过。AuthService 测试覆盖 permissionCodes 来自 EffectivePermissionService、空集合、稳定数组及敏感字段缺失；既有 EffectivePermissionService 测试覆盖无权限、跨角色去重、空白 code、缓存与错误映射。相关 CurrentUser 类型测试 fixture 已补充空权限集合。

## 15. 前端测试

`pnpm test`：107/107 通过。覆盖 mapper 的有效、重复、非法和缺失权限；localStorage 空权限；hasPermission；非系统授权用户、只有 isSystem 的无权用户、用户切换/退出、失权视图回退；OperationAudit 403 真实错误信息；既有审计加载、空态、筛选、分页和本地模式。

## 16. build、typecheck 和 lint

- 后端 `pnpm build`：通过。
- 后端 `pnpm typecheck`：通过。
- 后端 `pnpm lint`：通过。
- 前端 `pnpm run build`：通过，Vite 转换 114 个模块。
- `git diff --check`：通过。

## 17. E2E 结果

新增/更新 auth 与 operation-audit 定向 E2E 断言：有权限用户 `/auth/me` 包含 `operation-audit:read`，无权限用户为空数组，响应 ID 对应请求身份，未认证不能读取，OperationAudit 无权请求仍为 403。Codex 环境执行：

```bash
cd backend
pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/auth.e2e-spec.ts test/operation-audit.e2e-spec.ts
```

真实结果为 2 suites 未执行通过：Supertest 尝试监听 `0.0.0.0` 时沙箱返回 `listen EPERM: operation not permitted`，因此不伪造 E2E 通过。用户本机应运行同一命令完成验收。

## 18. 修改文件

- `backend/src/modules/auth/auth.module.ts`
- `backend/src/modules/auth/auth.service.ts`
- `backend/src/modules/auth/auth.service.spec.ts`
- `backend/src/modules/auth/interfaces/current-user.interface.ts`
- `backend/src/modules/authorization/authorization.module.ts`
- `backend/src/modules/authorization/guards/permission.guard.spec.ts`
- `backend/src/modules/file-asset/file-asset-access.service.spec.ts`
- `backend/src/modules/file-upload/file-upload.service.spec.ts`
- `backend/test/auth.e2e-spec.ts`
- `backend/test/operation-audit.e2e-spec.ts`
- `src/auth/authStateUtils.js` / `.test.js`
- `src/services/authService.js` / `.test.js`
- `src/pages/MaintenancePage.jsx` / `.test.js`
- `src/components/maintenance/OperationAuditPanel.jsx` / `.test.js`

## 19. 新增文件

- `src/auth/permissions.js`
- `src/auth/permissions.test.js`
- `src/components/maintenance/operationAuditViewModel.js`
- `docs/reports/stages/stage-40-49/STAGE_44_FRONTEND_PERMISSION_VISIBILITY_CLOSURE_REPORT.md`

## 20. Schema、migration 和 seed 状态

Stage 44 未修改 Prisma schema，未创建或修改 migration，未修改或执行 seed，也未执行数据库 reset、db push 或数据清理。Stage 43 Docker/Nginx/Compose 配置未在本阶段继续处理。

## 21. 人工验收步骤

1. 用拥有 `operation-audit:read` 的非系统角色登录，确认资料维护页显示“操作日志”，可查询真实日志。
2. 用无该权限的普通用户登录，确认入口隐藏，直接请求 API 返回 403。
3. 用 `isSystem=true` 但权限集合不含该 code 的测试身份，确认入口不会被 isSystem 强行显示。
4. 正在操作日志页时切换到无权用户，确认立即回到知识包页且旧日志不再显示。
5. 退出/制造 `/auth/me` 401、403、网络失败，确认旧入口和权限消失。
6. 制造 OperationAudit 403，确认显示后端映射的真实无权限提示而非伪数据。
7. 检查 `/auth/me` permissionCodes 与数据库有效角色权限一致，且响应无密码、token、cookie 或角色关联内部记录。

## 22. 已知限制

- 浏览器人工切换用户和 UI 验收尚未执行。
- Codex 沙箱不能监听端口，定向 E2E 需用户本机补验。
- 前端权限集合不是安全边界；任何新业务入口仍必须有后端 Guard。
- 本阶段只闭环 OperationAudit 入口，没有开展完整权限管理 UI 或所有按钮权限化。

## 23. 是否建议进入 Stage 45

权限契约、复用的有效权限来源、前端统一判断、失权回退、单元测试和构建检查均已完成；剩余本机定向 E2E 与浏览器人工验收是进入 Stage 45 前应完成的非阻塞验证。

**Stage 44条件通过，仍有非阻塞问题。**
