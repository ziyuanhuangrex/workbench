# Stage 51：生产认证适配器边界与 SSO 接入准备报告

## 1. 修改前认证流程

修改前，`AuthenticationGuard` 直接调用 `AuthIdentityProvider.extractIdentity()`，再把身份交给 `AuthService.resolveCurrentUser()`。实际只有 `DevelopmentAuthAdapter` 可运行；`AuthModule` 和 `AuthService.onModuleInit()` 都会拒绝 `baidu-sso`。这使“选择 provider”“验证外部身份”“映射本地用户”三项职责存在重复和混合。

请求中的开发用户名来自 `x-dev-user`。适配器执行 trim、转小写及格式校验；随后 `AuthService` 按 `externalId` 或 username 查询本地用户，不自动创建或修改用户。`/auth/me` 返回映射后的 `CurrentUser`，`permissionCodes` 由 `EffectivePermissionService` 根据本地角色权限关系实时计算。

修改前，缺失、无效、未映射或软删除用户返回 401，禁用和锁定用户返回 403。Stage 51 按契约将已映射但软删除用户调整为 403。

## 2. development auth 当前行为

- 继续使用 `x-dev-user` 切换开发身份。
- 继续拒绝空值、UUID、包含空格或不符合白名单字符规则的用户名。
- 仍只把标准化 username 和 `DEVELOPMENT` 来源交给用户映射层。
- development/test 环境保持可用。
- production 使用 development provider 继续由 Stage 50 配置校验 fail-closed；`AuthModule` 也保留第二道启动保护。
- 未改变现有开发用户及其本地权限计算结果。

## 3. 统一 provider adapter 接口

`AuthIdentityProvider` 现在明确包含：

- 稳定 provider 类型：`development` 或 `baidu-sso`；
- `authenticate(request)`：负责从请求提取凭据、验证真实性并只返回标准化身份；
- 认证失败通过统一业务异常明确拒绝。

`DevelopmentAuthAdapter` 已迁移到该接口。新增 `BaiduSsoAuthAdapter` 作为明确的 fail-closed 边界。未引入新的状态管理或重量级认证框架。

## 4. AuthenticationGuard 与 AuthService 的职责边界

- `AuthenticationGuard`：选择已注入的 provider，调用 `authenticate()`，把验证后的标准化身份交给 `AuthService`，并挂载 `request.currentUser`。
- provider adapter：只回答“请求者是谁以及其外部身份是否真实”，不计算业务权限。
- `AuthService`：只负责把已验证外部身份映射到现有本地用户、检查账户状态、计算本地权限并生成 `CurrentUser`。它不再选择 provider，也不解析 SSO Header 或 Token。
- `PermissionGuard`：继续作为“能做什么”的最终授权边界，行为未修改。

## 5. 标准化身份结构

当前结构保持最小且明确：`externalId?`、`username?`、`source`。没有 `userId` 或 `permissionCodes` 输入字段，因此 provider 或前端不能通过标准契约注入本地用户 ID 或权限。测试进一步验证：即使运行时对象被附加这些字段，映射结果仍只采用数据库用户和本地有效权限。

未来真实 SSO adapter 可在确认正式协议和 claim 后增补确有必要的 displayName、departmentCode 等标准化字段；本阶段没有臆造字段。

## 6. 用户映射规则

- 有 `externalId` 时只按稳定 `externalId` 查询，不回退到 username。
- development 身份允许沿用 username 查询，以保持现有开发流程。
- 非 development 身份必须提供稳定 `externalId`；只有可变 username 的 SSO 身份会被拒绝。
- username 冲突不会触发静默关联。
- 未映射身份返回 401，不自动创建生产用户。
- 已映射但软删除、禁用或锁定的用户返回 403。
- 本阶段没有修改任何用户数据。

## 7. permissionCodes 的来源

`permissionCodes` 继续完全来自 `EffectivePermissionService.getEffectivePermissions(user.id)`，即本地 User、Role、Permission 关系。provider 不参与授权，外部身份携带的权限或本地 userId 不会被信任。`/auth/me` 继续返回排序、去重后的真实本地权限代码。

## 8. baidu-sso fail-closed 行为

`AUTH_PROVIDER=baidu-sso` 现在能选择一个明确的 adapter，而不是在模块工厂阶段以“未知 provider”失败。但在真实验证能力未配置前，该 adapter 对所有受保护请求始终返回 401：

- 不因 username Header 存在而认证成功；
- 不信任前端提交的 userId、username 或 permissionCodes；
- 不解析并信任未验签 JWT；
- 不使用固定 Token、硬编码用户或 development 白名单；
- 不向 development provider 自动降级；
- 错误信息只说明 adapter 尚未配置，不回显凭据。

因此 Stage 51 没有宣称已接入真实百度 SSO。

## 9. 错误和日志脱敏

缺失或无效身份返回 401；已映射但删除、禁用或锁定返回 403；权限不足仍由 `PermissionGuard` 返回 403。现有认证日志只记录 provider/source、结果、稳定原因代码、本地 userId，以及 username/externalId 的 SHA-256 截断摘要。Baidu 占位 adapter 不读取、记录或回显 Authorization、Cookie、Token、Header 内容，测试确认错误序列化结果不含测试凭据。OperationAudit 没有接收原始认证凭据。

## 10. 仍缺少的真实百度 SSO 信息

正式接入前必须由百度内部身份平台或可信网关负责人确认：

1. 协议类型：OIDC、OAuth2、SAML、已签名 JWT、可信反向代理 Header 或其他协议；
2. issuer；
3. authorization endpoint；
4. token endpoint；
5. JWKS endpoint 或公钥来源与轮换机制；
6. clientId 及其安全配置方式；
7. redirect URI；
8. audience；
9. scope；
10. 稳定用户唯一标识 claim；
11. username、displayName、department claim；
12. Token 过期、刷新及撤销方式；
13. 登出地址与单点登出语义；
14. 网关是否清理并重写可信 Header，以及应用与网关之间的信任边界；
15. 时钟偏差容忍策略；
16. 内网证书、CA、TLS 和证书轮换要求；
17. 未映射用户的审批、预创建或显式拒绝策略。

没有在代码、配置或文档中填写假的地址、clientId、公钥或密钥。

## 11. 修改文件清单

- `backend/src/modules/auth/interfaces/auth-identity-provider.interface.ts`
- `backend/src/modules/auth/adapters/development-auth.adapter.ts`
- `backend/src/modules/auth/guards/authentication.guard.ts`
- `backend/src/modules/auth/auth.module.ts`
- `backend/src/modules/auth/auth.service.ts`
- `backend/src/modules/auth/auth.service.spec.ts`
- `backend/test/auth.e2e-spec.ts`

## 12. 新增文件清单

- `backend/src/modules/auth/adapters/baidu-sso-auth.adapter.ts`
- `docs/reports/stages/stage-50-59/STAGE_51_AUTH_PROVIDER_ADAPTER_FOUNDATION_REPORT.md`

未修改 Prisma schema、migration、seed、用户数据或前端生产代码。

## 13. 所有测试命令及真实结果

执行日期：2026-07-23。

| 命令 | 真实结果 |
| --- | --- |
| `pnpm exec jest --config jest.config.cjs --runInBand src/modules/auth/auth.service.spec.ts src/modules/authorization/guards/permission.guard.spec.ts` | 通过：2 suites，21 tests |
| `pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/auth.e2e-spec.ts` | 未通过：3 tests 在 Nest 初始化阶段均因无法连接 `localhost:5432` 失败，不是断言失败 |
| `pnpm test --runInBand`（backend） | 通过：45 suites，401 tests |
| `pnpm build`（backend） | 通过 |
| `pnpm typecheck`（backend） | 通过 |
| `pnpm lint`（backend） | 通过 |
| `pnpm config:check`（backend） | 通过；输出仅含非敏感摘要 |
| `pnpm test`（frontend） | 通过：133 tests |
| `pnpm run build`（frontend） | 通过 |
| `git diff --check` | 通过，无空白错误 |

完整后端单元测试包含 Stage 50 配置测试，继续覆盖 production 禁止 development provider。前端完整测试包含 Stage 45 的并发 401 去重、认证状态清理与重新认证契约。

## 14. 未执行或失败的验证

认证定向 E2E 已真实执行但未进入 HTTP 断言：Codex 环境无法访问用户本机 PostgreSQL `localhost:5432`，Prisma 在应用初始化时返回 `PrismaClientInitializationError`。没有执行 reset、db push、seed 或 migration，也没有把 E2E 写成通过。

真实百度 SSO 联调未执行，这是 Stage 51 明确范围边界；当前 adapter 必然拒绝所有请求。Docker、Nginx、Compose 未执行。

用户本机补验命令：

```bash
cd /Users/huangziyuan/Documents/Codex/2026-07-06/react-vite-demo-1-2-3/backend
pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/auth.e2e-spec.ts
```

## 15. 用户本机验收步骤

1. 保持 PostgreSQL 可访问，使用 development/test 配置运行上述认证 E2E，确认 3/3 通过。
2. 在非 production 环境以现有允许的 `x-dev-user` 调用 `/api/v1/auth/me`，确认用户与 Stage 44 权限代码不变。
3. 使用缺失、空白、UUID 或非法开发用户名，确认返回 401。
4. 使用软删除、禁用和锁定测试用户，确认返回 403。
5. 使用无业务权限的正常用户访问受保护接口，确认 `PermissionGuard` 返回 403。
6. 临时以安全测试配置设置 `AUTH_PROVIDER=baidu-sso`，启动服务后向受保护接口分别提交 username Header、Bearer Token 和未验签 JWT，确认全部返回 401，且日志不出现凭据。
7. 确认 401 仍触发 Stage 45 前端统一会话失效流程；403 不清除登录状态。
8. 不要在真实 production 中启用 `baidu-sso`，直到第 10 节契约确认并完成真实密码学验证实现。

## 16. 已知限制

- Baidu SSO adapter 只是安全占位边界，不具备真实认证能力。
- 尚未确认百度内部协议、端点、claims、证书和网关信任模型。
- 未映射的生产 SSO 用户当前明确拒绝，不自动创建；未来策略需要业务和安全负责人确认。
- 当前标准化身份只包含现有映射真正需要的字段；部门等外部 claim 尚未接入。
- 用户本机数据库环境中的认证 E2E 仍需补验。

## 17. 是否建议进入 Stage 52

当前不建议直接进入 Stage 52。适配器架构、fail-closed 边界和所有非数据库自动化验证均已完成，但认证定向 E2E 因 Codex 环境无法连接本机 PostgreSQL 尚未取得通过结果。用户在可连接数据库的本机补验通过后，可将 Stage 51 标记为验收通过并再决定是否进入 Stage 52。真实百度 SSO 接入仍需先取得第 10 节外部契约资料。

**结论：Stage 51 未通过，存在阻塞问题（待用户本机补验认证 E2E；真实百度 SSO 按范围未接入）。**
