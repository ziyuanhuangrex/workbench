# Stage 23 Authentication Foundation Report

## 1. 本阶段目标

本阶段建立认证基础与身份适配层，只解决“当前请求对应哪个数据库 User”。

本阶段不实现真实百度 SSO、JWT、Session、登录接口、Permission Guard、Permission Decorator、最终权限计算或 Favorite / RecentUsage `userKey` 迁移。

## 2. AuthModule

新增 `AuthModule`。

职责：

- 注册 AuthController；
- 注册 AuthService；
- 注册 AuthUserRepository；
- 注册 DevelopmentAuthAdapter；
- 根据 `AUTH_PROVIDER` 注册 `AuthIdentityProvider`；
- 注册全局 `AuthenticationGuard`。

## 3. AuthIdentityProvider

新增 `AuthIdentityProvider` 接口。

职责：

- 从请求中提取外部身份声明；
- 返回标准化 `AuthenticatedIdentity`；
- 不返回数据库 User；
- 不查询 Role 或 Permission；
- 不处理权限。

## 4. DevelopmentAuthAdapter

新增 `DevelopmentAuthAdapter`。

行为：

- 读取 `x-dev-user`；
- Header 缺失返回 `UNAUTHORIZED`；
- Header 空值返回 `UNAUTHORIZED`；
- username trim 后转小写；
- 拒绝 UUID 形式的 User ID；
- 不接受 Role、Permission 或 isSystem 信息；
- 返回 `source=DEVELOPMENT`。

## 5. CurrentUser

新增稳定 `CurrentUser` 结构。

字段：

- `id`
- `externalId`
- `username`
- `displayName`
- `departmentId`
- `userType`
- `status`
- `isSystem`
- `authenticationSource`

不包含 email、phone、employeeNumber、Role、Permission、Token、Cookie、Session、SSO Ticket 或 password。

## 6. CurrentUser Request 类型

新增 `RequestWithCurrentUser`。

`AuthenticationGuard` 将解析后的 `CurrentUser` 挂载到 `request.currentUser`。

不将完整 Prisma User 对象挂到 Request。

## 7. Authentication Guard

新增 `AuthenticationGuard`。

职责：

- 读取 `@Public()` metadata；
- Public 路由直接放行；
- 非 Public 路由调用 AuthIdentityProvider；
- 调用 AuthService 映射数据库 User；
- 将 CurrentUser 挂载到 request；
- 不计算权限；
- 不读取 Role 或 Permission。

## 8. Public Decorator

新增 `@Public()`。

本阶段用于跳过身份认证。

它不代表未来权限 Guard 的跳过逻辑。

## 9. CurrentUser Decorator

新增 `@CurrentUser()`。

职责：

- 从 request 读取 CurrentUser；
- 不查询数据库；
- 不解析 Header；
- request 中没有 CurrentUser 时返回 `UNAUTHORIZED`。

## 10. AUTH_PROVIDER 配置

新增后端环境变量：

- `AUTH_PROVIDER`

允许值：

- `development`
- `baidu-sso`

当前只实现 `development`。

`.env.example` 已加入：

- `AUTH_PROVIDER=development`

未新增真实 SSO 密钥、JWT_SECRET、Cookie Secret 或任何真实凭证。

## 11. production 保护

如果 `NODE_ENV=production` 且 `AUTH_PROVIDER=development`：

- 应用启动失败；
- 记录脱敏错误日志；
- 不允许 production 请求通过 `x-dev-user` 伪造身份。

如果配置为未实现 provider，例如 `baidu-sso`：

- 启动失败；
- 不自动回退 development。

## 12. User 映射

AuthService 根据 `AuthenticatedIdentity` 查询 User：

- development 当前使用 username；
- 未来 Baidu SSO 可优先使用 externalId；
- 不自动创建 User；
- 不更新 User；
- 不更新 `lastLoginAt`；
- 不查询 UserRole、RolePermission、Role 或 Permission。

## 13. User 状态处理

状态语义：

- User 不存在或已软删除：`UNAUTHORIZED`
- User `DISABLED`：`FORBIDDEN`
- User `LOCKED`：`FORBIDDEN`
- User `ACTIVE`：认证成功并映射为 CurrentUser

## 14. /auth/me

新增 API：

- `GET /api/v1/auth/me`

该接口受认证保护。

返回 CurrentUser，不返回 email、phone、employeeNumber、Role、Permission、UserRole、Token、Cookie、Session、SSO Ticket 或 password。

## 15. 当前受保护接口

当前受保护接口：

- `GET /api/v1/auth/me`

本阶段不保护全部业务 API，避免突然改变 Stage 1-22 的既有接口调用方式。

## 16. 当前 Public 接口

当前 Public：

- `GET /health`
- `GET /api/v1/system/ping`
- System 其它演示接口
- BusinessScene
- BusinessStage
- Product
- MaterialType
- KnowledgePackage
- FileAsset
- FileVersion
- PackageFile
- Search
- Favorite
- RecentUsage
- Department
- Role
- Permission
- RolePermission
- User
- UserRole

后续 Permission Guard 阶段再逐步收紧业务 API。

## 17. 日志脱敏

认证日志不记录：

- `x-dev-user` 明文；
- username 明文；
- externalId 明文；
- Header 全文；
- Authorization；
- Cookie；
- Token；
- SSO Ticket；
- email；
- phone；
- employeeNumber；
- 密钥。

日志使用：

- `usernameHash`
- `externalIdHash`

## 18. 异常映射

异常映射：

- 缺少身份信息：`UNAUTHORIZED`
- 身份格式非法：`UNAUTHORIZED`
- User 不存在：`UNAUTHORIZED`
- User 已软删除：`UNAUTHORIZED`
- User DISABLED：`FORBIDDEN`
- User LOCKED：`FORBIDDEN`
- 未支持 Auth Provider：启动配置错误
- production 使用 development provider：启动配置错误

未创建第二套错误响应。

## 19. 创建文件

- `backend/src/config/auth/auth.config.ts`
- `backend/src/modules/auth/auth.constants.ts`
- `backend/src/modules/auth/auth.controller.ts`
- `backend/src/modules/auth/auth.module.ts`
- `backend/src/modules/auth/auth.service.ts`
- `backend/src/modules/auth/auth-user.repository.ts`
- `backend/src/modules/auth/adapters/development-auth.adapter.ts`
- `backend/src/modules/auth/decorators/current-user.decorator.ts`
- `backend/src/modules/auth/decorators/public.decorator.ts`
- `backend/src/modules/auth/guards/authentication.guard.ts`
- `backend/src/modules/auth/interfaces/auth-identity-provider.interface.ts`
- `backend/src/modules/auth/interfaces/authenticated-identity.interface.ts`
- `backend/src/modules/auth/interfaces/current-user.interface.ts`
- `backend/src/modules/auth/interfaces/request-with-current-user.interface.ts`
- `backend/src/modules/auth/auth.service.spec.ts`
- `backend/test/auth.e2e-spec.ts`
- `docs/backend/AUTHENTICATION_FOUNDATION_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_23_AUTHENTICATION_FOUNDATION_REPORT.md`

## 20. 修改文件

- `backend/.env.example`
- `backend/src/app.module.ts`
- `backend/src/config/app-config.service.ts`
- `backend/src/config/config-validation.ts`
- `backend/src/config/configuration.ts`
- 现有 Controller 文件：增加 `@Public()`，保持 Stage 1-22 API 调用方式不变。

## 21. 新增依赖

无。

## 22. 是否创建 Migration

否。

## 23. 是否修改 Prisma Model

否。

## 24. db:generate 结果

执行：

- `pnpm db:generate`

结果：

- 通过；
- Prisma Client v6.19.3 已生成。

## 25. build 结果

执行：

- `pnpm build`

结果：

- 通过。

## 26. typecheck 结果

执行：

- `pnpm typecheck`

结果：

- 通过。

## 27. lint 结果

执行：

- `pnpm lint`

结果：

- 通过。

## 28. unit test 结果

执行：

- `pnpm test`

结果：

- 通过；
- Test Suites：27 passed；
- Tests：277 passed。

## 29. e2e 结果

执行：

- `pnpm test:e2e`

结果：

- 未通过；
- 失败原因是 Codex 沙箱禁止本地端口监听；
- 核心错误为 `listen EPERM: operation not permitted 0.0.0.0`；
- 已保留 `backend/test/auth.e2e-spec.ts`；
- 未删除测试；
- 未使用 `test.skip`；
- 未修改监听方式规避沙箱限制。

## 30. 前端构建结果

项目根目录执行：

- `pnpm run build`

结果：

- 通过。

## 31. 是否实现 JWT

否。

## 32. 是否接入百度 SSO

否。

仅预留 `baidu-sso` provider 名称和 Auth Adapter 边界。

## 33. 是否实现 Permission Guard

否。

## 34. 是否计算最终权限

否。

未查询 UserRole、RolePermission、Role 或 Permission。

## 35. 是否修改 User

否。

未修改 User Model、UserService、UserController 或 UserRepository。

## 36. 是否修改 UserRole

否。

未修改 UserRole Model、Service、Controller 或 Repository。

## 37. 是否修改 Favorite / RecentUsage

否。

Favorite / RecentUsage 仍使用开发阶段临时 `userKey`。

## 38. 是否修改前端

否。

## 39. 是否存在真实密钥

否。

未新增 JWT_SECRET、SSO_CLIENT_SECRET、Cookie Secret 或对象存储密钥。

## 40. 当前阻塞项

当前唯一阻塞项是 Codex 沙箱环境禁止本地端口监听，导致 e2e 测试无法在该环境完成。

在允许监听本地端口的开发环境中，需要重新执行：

- `pnpm test:e2e`

## 41. 下一阶段建议

下一阶段可以继续设计 Permission Guard 或真实 BaiduSsoAuthAdapter。

建议保持阶段边界：

- BaiduSsoAuthAdapter 只负责身份解析；
- Permission Guard 只负责权限拦截；
- 用户最终权限计算单独封装；
- Favorite / RecentUsage 的 `userKey` 迁移单独设计。

## 42. Stage 23 验收结论

Stage 23 Authentication Foundation 后端代码、Prisma Client 生成、build、typecheck、lint、单元测试和前端构建均已通过。

本阶段严格限制在认证基础与身份适配层，未创建 Migration，未修改 Prisma Model，未实现 JWT、百度 SSO、Permission Guard 或最终权限计算，未修改前端。

由于当前 Codex 沙箱 `listen EPERM`，e2e 测试需要在可监听端口的本地或 CI 环境复验。
