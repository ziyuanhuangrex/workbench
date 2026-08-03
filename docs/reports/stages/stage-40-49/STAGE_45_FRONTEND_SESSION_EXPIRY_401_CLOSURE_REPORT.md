# Stage 45 前端登录失效与 401 状态统一处理闭环报告

## 1. 原始问题

公共 API 层能够把 HTTP 401 映射为 `ApiUnauthorizedError`，但不会把会话失效同步给认证状态层。调用方各自收到错误后，`AuthProvider` 中的上一用户、权限以及主应用内存中的收藏、最近使用、检索结果和维护页数据仍可能短暂保留。并发请求同时返回 401 时，也没有统一的去重入口。

## 2. 修改前的 401 处理方式

- `apiClient` 只负责构造并抛出 `ApiUnauthorizedError`。
- `/auth/me` 初始化失败时，只有 `AuthProvider.refreshCurrentUser` 会更新认证状态。
- 普通业务 Service 的 401 由各页面或功能自己的错误态处理，缺少全局认证失效联动。
- `MaintenancePage` 已能在用户权限消失时从操作日志回退到知识包，但其前提是 `currentUser` 已经被清空。

## 3. 统一处理机制及触发流程

新增轻量级 `sessionExpiry` 通知通道，不引入新的状态管理库。JSON 请求和文件下载请求都在公共 `apiClient` 响应处理处识别 401，并调用统一通知入口；认证 Provider 订阅该通知并一次性切换到未认证状态。流程为：

`任意真实 API 返回 401 → apiClient 构造 ApiUnauthorizedError → sessionExpiry 通知 → AuthProvider 清空认证身份 → App 清空用户作用域视图 → 展示重新认证提示`。

原始 `ApiUnauthorizedError` 仍会返回给业务调用方，非 401 错误仍保持原有错误类型和处理路径。该通知本身不会调用 `/auth/me`，因此不会形成自动重试或请求循环；`/auth/me` 自身返回 401 时也只由统一通知写入未认证状态，局部 catch 不重复写入。

## 4. currentUser、permissionCodes 和用户缓存清理

- 统一失效状态将 `currentUser` 设置为 `null`。
- `permissionCodes` 属于 `currentUser`，随用户对象一起清除，不会保留上一用户权限。
- API 模式下清空内存中的收藏、最近使用、收藏 pending 状态、焦点知识包、维护知识包和检索结果。
- 失效时递增检索请求序号，使先前用户尚未完成的检索响应失效，避免旧响应回填。
- 项目没有持久化真实 CurrentUser 或 permissionCodes 的前端认证缓存；开发用户名是恢复开发身份所需的配置，因此保留。
- 未删除普通 localStorage 数据和与认证无关的用户设置；localStorage 数据模式不执行 API 会话清理。

## 5. 并发 401 去重策略

通知通道使用会话级 latch。第一次 401 会通知所有订阅者，随后同一批或同一失效周期内的 401 直接忽略，因而只进行一次主要认证清理和一次提示状态切换。用户明确点击重试或切换开发身份时重置 latch；新的 `/auth/me` 请求若再次返回 401，仍可开启下一次有效通知。

## 6. 受保护页面和旧数据清理

发生 401 后，顶层活动页面切回 `workbench`，操作日志页面不再渲染；`currentUser` 为空也会立即移除 `operation-audit:read` 入口，并由现有维护页权限逻辑将审计视图回退至知识包视图。旧操作日志组件随受保护页面卸载，其数据不再可见。检索、收藏、最近使用和维护知识包等上一用户数据同时清空。

## 7. development auth 模式恢复

现有开发身份用户名和切换机制保持不变。页面显示“登录状态已失效，请重新登录。”以及现有“重试”按钮；重试会重新调用 `/auth/me`。开发用户切换也会保存新的白名单用户名并重新请求 `/auth/me`，成功后用响应中的新用户和新 `permissionCodes` 完整替换旧状态，不复用旧权限。未新增正式 SSO/OIDC 登录页面。

## 8. 修改和新增文件

### 修改文件

- `src/services/apiClient.js`：在公共 JSON/Blob 请求层触发统一 401 通知。
- `src/services/apiClient.test.js`：覆盖统一通知、并发去重以及非 401 边界。
- `src/auth/AuthProvider.jsx`：订阅会话失效并在显式重新认证时重置通知 latch。
- `src/auth/authStateUtils.js`：增加失效和重新认证状态构造函数，统一 401 提示。
- `src/auth/authStateUtils.test.js`：验证用户/权限清空与新用户权限替换。
- `src/main.jsx`：清空用户作用域内存状态、撤销旧检索结果并回退安全页面。

### 新增文件

- `src/auth/sessionExpiry.js`
- `src/auth/sessionExpiry.test.js`
- `src/auth/sessionScopedState.js`
- `src/auth/sessionScopedState.test.js`
- `docs/reports/stages/stage-40-49/STAGE_45_FRONTEND_SESSION_EXPIRY_401_CLOSURE_REPORT.md`

工作区内其他已有 Stage 39–44 及部署相关修改均保留，未回滚或覆盖。

## 9. 测试与验证结果

### 前端定向测试

命令：

```bash
node --test src/services/apiClient.test.js src/auth/sessionExpiry.test.js src/auth/sessionScopedState.test.js src/auth/authStateUtils.test.js src/pages/MaintenancePage.test.js
```

结果：通过，19 tests，19 passed，0 failed。覆盖 JSON/Blob 401、并发去重、403/400/404/500/网络错误、认证状态清理、新权限重新获取语义、受保护视图回退和操作日志入口权限消失。

### 前端完整测试

命令：`pnpm test`

结果：通过，115 tests，115 passed，0 failed，0 skipped。

### 前端生产构建

命令：`pnpm run build`

结果：通过；Vite 8.1.3，116 modules transformed，构建完成。

### Git 差异检查

命令：`git diff --check`

结果：通过，无空白错误。

### Lint

`package.json` 没有前端 lint 脚本，因此未执行 lint；未伪造结果。

## 10. 未执行或失败的验证

- 没有失败的自动化验证。
- 尚未在真实浏览器中制造并发 401 并完成人工视觉与交互验收。
- 本阶段按范围要求未执行后端、数据库、Docker、Nginx 或 Compose 验证。

## 11. 人工验收步骤

1. 使用 API 数据模式和有效开发身份打开工作台，确认 `/auth/me` 返回当前用户及权限。
2. 进入资料维护的“操作日志”，确认有权限时入口和日志数据正常显示。
3. 让开发身份失效，或在开发工具中使任意普通 API 请求返回 401。
4. 确认只出现一次主要提示“登录状态已失效，请重新登录。”，页面回到安全的工作台状态。
5. 确认操作日志入口、旧日志、旧收藏、旧最近使用、旧检索结果和旧维护数据不再显示。
6. 同时触发多个 API 请求并让它们都返回 401，确认没有重复提示、重复跳转或无限请求。
7. 分别制造 403、400、404、500 和网络失败，确认不会被转换为会话失效。
8. 恢复有效开发身份并点击“重试”，确认重新请求 `/auth/me`，展示新用户，并仅使用新响应中的 `permissionCodes`。
9. 切换为另一个开发用户，再次确认操作日志入口随新权限出现或消失。
10. 在 localStorage 模式打开应用，确认本地演示身份和普通本地数据不受 API 会话机制影响。

## 12. 已知限制

- 当前仍使用项目既有的 development auth 身份切换和重试交互，不包含正式登录页或 SSO/OIDC 跳转。
- 会话失效提示复用全页认证错误面板，而非独立 Toast；这保证并发失效只显示一次，但视觉体验仍需浏览器人工确认。
- 用户作用域状态由当前顶层应用显式清理；未来新增新的用户私有内存缓存时，应同时接入该清理边界。

## 13. 是否建议进入 Stage 46

统一 401 识别、认证与权限清理、并发去重、受保护页面回退、重新认证恢复及非 401 边界均已由自动化测试和生产构建验证。浏览器人工验收尚未执行，为非阻塞项。

**Stage 45 条件通过，仍有非阻塞问题。**
