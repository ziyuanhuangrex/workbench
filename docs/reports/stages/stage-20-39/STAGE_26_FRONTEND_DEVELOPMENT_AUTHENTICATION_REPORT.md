# Stage 26 Frontend Development Authentication Integration Report

## 1. 执行范围

本阶段执行的是前端开发阶段认证集成。

已完成：

- 前端统一认证配置。
- 开发身份 Provider。
- `/auth/me` 前端调用能力。
- API Client 的 `x-dev-user` 开发请求头。
- Auth 状态管理。
- 开发身份切换器。
- 后端 CORS 允许 `x-dev-user`。
- 前端测试和构建验证。
- 后端常规构建与测试验证。

未执行：

- 未实现真实百度 SSO。
- 未实现 JWT。
- 未实现 Session/Cookie 登录。
- 未实现登录页面。
- 未实现前端权限控制。
- 未迁移 Favorite / RecentUsage 的 `userKey`。
- 未修改 Prisma Model、Migration 或 Seed 业务逻辑。

## 2. 新增环境变量

新增：

```env
VITE_AUTH_PROVIDER=development
VITE_DEV_USERNAME=dev-system-admin
```

已写入：

- `.env.example`
- `.env.development`
- `.env.test`
- `.env.production`

说明：

- `VITE_AUTH_PROVIDER` 当前仅支持 `development`。
- `VITE_DEV_USERNAME` 仅用于开发阶段身份模拟。
- 生产环境不会发送 `x-dev-user`。

## 3. Auth Config

新增 `src/auth/authConfig.js`。

职责：

- 集中读取 `appConfig`。
- 判断当前是否为 API 模式。
- 判断是否允许发送开发身份头。
- 判断是否展示开发身份切换器。
- 在 production 环境阻止 development provider 生效。

其它前端模块不直接读取 `import.meta.env`。

## 4. Development Identity Provider

新增：

- `src/auth/developmentIdentityProvider.js`
- `src/auth/developmentIdentityStore.js`

支持的开发用户：

- `dev-system-admin`
- `dev-knowledge-admin`
- `dev-knowledge-user`
- `dev-no-permission`
- `dev-disabled-user`
- `dev-locked-user`

身份解析优先级：

```text
URL devUser > localStorage > VITE_DEV_USERNAME
```

白名单校验会拒绝 UUID、role code、permission code 和未知用户名。

## 5. API Client

修改 `src/services/apiClient.js`。

新增能力：

- `get`
- `post`
- `put`
- `patch`
- `delete`
- 自动拼接 `appConfig.apiBaseUrl`
- API 模式下可附加 `x-dev-user`
- 统一解析 `{ data }` 响应
- 区分 401、403、网络错误和一般 HTTP 错误

保留原有 localStorage / mock 数据方法，未破坏现有前端数据模式。

## 6. Auth Service

新增 `src/services/authService.js`。

职责：

- 请求 `/auth/me`。
- 只保留安全的 `CurrentUser` 字段。
- 丢弃 roles、permissions、token、email、phone、employeeNumber 等不应进入前端认证状态的数据。

## 7. Auth Provider

新增：

- `src/auth/AuthProvider.jsx`
- `src/auth/AuthContext.jsx`
- `src/auth/useAuth.js`
- `src/auth/authStatus.js`
- `src/auth/authStateUtils.js`

行为：

- localStorage 模式不调用后端认证接口。
- API 模式调用 `/auth/me`。
- 401 显示未认证。
- 403 显示无权限。
- 网络错误显示认证服务异常。

## 8. 开发身份切换器

新增 `src/components/development/DevelopmentIdentitySwitcher.jsx`。

展示条件：

- 非 production。
- `VITE_AUTH_PROVIDER=development`。
- 开发身份功能可用。

生产环境隐藏。

## 9. 后端 CORS

修改：

- `backend/src/config/cors/cors.config.ts`
- `backend/src/bootstrap.ts`

最小变更：

- CORS 允许 `x-dev-user`。
- 同时保留 `Content-Type`、`Accept`、`x-request-id`。

未修改认证、权限、数据库或业务模块。

## 10. CurrentUser 字段

前端认证状态只保存：

- `id`
- `externalId`
- `username`
- `displayName`
- `departmentId`
- `userType`
- `status`
- `isSystem`
- `authenticationSource`

未保存：

- `roles`
- `permissions`
- `token`
- `email`
- `phone`
- `employeeNumber`

## 11. Auth 状态

支持：

- `idle`
- `loading`
- `authenticated`
- `unauthorized`
- `forbidden`
- `error`

## 12. 测试文件

新增：

- `src/auth/authConfig.test.js`
- `src/auth/developmentIdentityProvider.test.js`
- `src/auth/authStateUtils.test.js`
- `src/services/apiClient.test.js`
- `src/services/authService.test.js`

覆盖：

- 开发身份白名单。
- URL / localStorage / env 优先级。
- 生产环境禁止开发身份头。
- API Client 请求头与错误映射。
- CurrentUser 安全字段裁剪。
- localStorage 模式不依赖后端认证。

## 13. 运行验证

### 前端测试

命令：

```bash
pnpm test
```

结果：

```text
通过，23 个测试全部通过。
```

### 前端构建

命令：

```bash
pnpm run build
```

结果：

```text
通过，Vite 构建成功。
```

### 后端 db generate / build / typecheck / lint / unit test

命令：

```bash
cd backend
pnpm db:generate
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

结果：

```text
全部通过。
pnpm test：34 个测试套件、305 个测试全部通过。
```

备注：

Prisma 输出 `package.json#prisma` deprecated 警告，为既有 Stage 25 种子配置提示，不影响本阶段验证。

### 后端 e2e

命令：

```bash
cd backend
pnpm test:e2e
```

结果：

```text
未通过，20 个 e2e 测试套件均因 Codex 沙箱 listen EPERM 失败。
```

失败原因：

```text
listen EPERM: operation not permitted 0.0.0.0
```

该问题与前序阶段报告一致，属于当前执行环境限制，不是本阶段业务改动导致。

### Seed 幂等验证

命令：

```bash
cd backend
pnpm db:seed
pnpm db:seed
```

结果：

```text
两次均未执行成功。
```

原因：

```text
Environment variable not found: DATABASE_URL.
```

本机未配置 PostgreSQL `DATABASE_URL`，因此无法验证种子幂等。未修改 seed 文件。

### 联调测试结果

由于本机未配置 `DATABASE_URL`，后端开发测试用户和权限 Seed 未能写入数据库，因此未进行真实数据库联调。

| 场景 | 结果 |
| --- | --- |
| `dev-system-admin` | 待具备 `DATABASE_URL` 后验证 |
| `dev-knowledge-admin` | 待具备 `DATABASE_URL` 后验证 |
| `dev-knowledge-user` | 待具备 `DATABASE_URL` 后验证 |
| `dev-no-permission` | 待具备 `DATABASE_URL` 后验证 |
| `dev-disabled-user` | 待具备 `DATABASE_URL` 后验证 |
| `dev-locked-user` | 待具备 `DATABASE_URL` 后验证 |
| 缺少开发身份 | 待具备 `DATABASE_URL` 后验证 |

未伪造联调通过结果。

## 14. 是否修改前端业务

未修改知识检索、资料维护、推荐、最近使用、收藏等业务逻辑。

本阶段只新增认证状态外壳、开发身份请求头和 API Client 基础能力。

## 15. 是否修改后端业务

未修改后端业务模块。

仅调整 CORS 允许开发身份请求头。

## 16. 是否新增真实认证

否。

未新增：

- JWT
- Session
- Cookie 登录
- 百度 SSO
- Passport
- 登录页
- 前端权限控制

## 17. 是否影响 localStorage 演示模式

不影响。

localStorage 模式：

- 不调用 `/auth/me`。
- 不依赖后端。
- 继续使用本地数据。

## 18. 是否影响 API Repository

已有 API Repository 占位仍保留。

本阶段新增统一 API Client 能力，为后续把 Repository 切换到真实 REST API 做准备。

当前业务 Repository 的真实后端联调仍属于后续阶段。

### 是否仍存在直接 fetch

本阶段检查 `src` 后，未发现业务组件或 Repository 中散落的直接 `fetch(` 调用。

认证和未来 API 请求统一通过 `src/services/apiClient.js`。

## 19. 安全说明

- `VITE_` 环境变量会暴露给浏览器。
- 不允许在前端环境变量保存服务端密钥。
- `x-dev-user` 仅用于开发模式。
- production 环境不会发送开发身份头。
- 真实用户身份未来应由百度 SSO、网关或后端认证上下文提供。

### 当前技术债务

- 业务 API Repository 仍是前端占位实现，尚未逐模块切换为真实 REST API。
- 后端 e2e 在当前 Codex 沙箱中受 `listen EPERM` 限制，需在允许监听端口的环境复验。
- Seed 幂等验证需要本机或内网环境提供 `DATABASE_URL`。
- production 环境如果误配置 `VITE_AUTH_PROVIDER=development`，前端会显示安全配置错误并拒绝发送开发身份头；真实上线前应替换为后续正式认证 Provider。

## 20. 创建文件

- `docs/frontend/DEVELOPMENT_AUTHENTICATION_INTEGRATION_SPEC.md`
- `docs/frontend/AUTHENTICATION_DEVELOPMENT_GUIDE.md`
- `docs/reports/stages/stage-20-39/STAGE_26_FRONTEND_DEVELOPMENT_AUTHENTICATION_REPORT.md`
- `src/api/apiErrors.js`
- `src/auth/AuthContext.jsx`
- `src/auth/AuthProvider.jsx`
- `src/auth/authConfig.js`
- `src/auth/authConfig.test.js`
- `src/auth/authStateUtils.js`
- `src/auth/authStateUtils.test.js`
- `src/auth/authStatus.js`
- `src/auth/developmentIdentityProvider.js`
- `src/auth/developmentIdentityProvider.test.js`
- `src/auth/developmentIdentityStore.js`
- `src/auth/useAuth.js`
- `src/components/development/DevelopmentIdentitySwitcher.jsx`
- `src/services/authService.js`
- `src/services/authService.test.js`
- `src/services/apiClient.test.js`

## 21. 修改文件

- `.env.example`
- `.env.development`
- `.env.test`
- `.env.production`
- `package.json`
- `src/config/appConfig.js`
- `src/services/apiClient.js`
- `src/main.jsx`
- `src/components/layout/TopHeader.jsx`
- `src/styles.css`
- `backend/src/config/cors/cors.config.ts`
- `backend/src/bootstrap.ts`

## 22. 下一阶段建议

建议下一阶段再做：

1. 后端 `/auth/me` 与 API 模式前端联调。
2. 后端返回 CurrentUser 字段一致性验证。
3. 真实百度 SSO 适配方案。
4. 前端 Repository 从 localStorage 切换到 API 的逐模块联调。
5. Favorite / RecentUsage 的 `userKey` 后端身份上下文迁移。

## 23. Stage 26 验收结论

```text
Stage 26 代码验收通过，数据库 Seed 与完整 e2e 联调待环境具备后复验。
```

满足：

- 已建立统一 API Client。
- API Client 统一处理开发认证 Header。
- 开发身份未散落在业务组件。
- Auth Config 集中管理。
- Development Identity Provider 已实现。
- 开发身份经过白名单校验。
- production 不发送 `x-dev-user`。
- production 不显示开发身份切换器。
- CurrentUser 前端结构稳定。
- Auth Service 已实现。
- `/auth/me` 已接入。
- Auth Provider 已接入应用启动流程。
- 401 与 403 已区分。
- localStorage 模式不被后端认证阻塞。
- API 模式统一携带开发身份。
- 未实现 JWT。
- 未实现 Session。
- 未实现真实登录。
- 未接入真实百度 SSO。
- 未实现前端按钮级权限。
- 未修改 Prisma Model。
- 未创建 Migration。
- 未迁移 Favorite / RecentUsage userKey。
- 未加入真实密钥。
- 前端测试和构建通过。
- 后端 build、typecheck、lint、unit test 通过。
