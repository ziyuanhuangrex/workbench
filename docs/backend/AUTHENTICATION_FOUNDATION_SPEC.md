# Authentication Foundation Spec

## 1. 本阶段认证目标

本阶段建立认证基础与身份适配层，只解决“当前请求对应哪个数据库 User”。

本阶段不开发权限判断，不实现 JWT、Session、百度 SSO、登录页面、密码登录、Permission Guard 或最终权限计算。

## 2. 认证与授权的区别

认证回答：

- 当前请求是谁？
- 是否能映射到一个 ACTIVE User？

授权回答：

- 当前用户能不能访问某个资源或执行某个操作？

本阶段只做认证，不做授权。

## 3. AuthIdentityProvider 接口

`AuthIdentityProvider` 是认证适配层的稳定接口。

职责：

- 从请求中提取外部身份声明；
- 返回标准化 `AuthenticatedIdentity`；
- 不返回数据库 User；
- 不返回 Role 或 Permission；
- 不处理业务权限。

当前 `AuthenticatedIdentity` 字段：

- `externalId?`
- `username?`
- `source`

至少需要 `externalId` 或 `username` 之一存在。

## 4. DevelopmentAuthAdapter

`DevelopmentAuthAdapter` 是本地开发和测试使用的认证适配器。

当前读取 Header：

- `x-dev-user`

处理规则：

- Header 值表示 username；
- trim 后不能为空；
- 统一转为小写；
- 不接受 UUID 作为 User ID；
- 不接受 Role 或 Permission 信息；
- 只输出 `username` 和 `source=DEVELOPMENT`。

## 5. CurrentUser 结构

`CurrentUser` 是稳定的当前用户结构。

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

不包含：

- email；
- phone；
- employeeNumber；
- Token；
- Cookie；
- SSO Ticket；
- Role；
- Permission。

不会把完整 Prisma User 对象挂到 Request。

## 6. x-dev-user 的临时性质

`x-dev-user` 仅用于 development / test 阶段。

它是开发阶段临时身份输入方式，不是正式认证凭证。

正式接入百度 SSO 或内网网关后，应由认证适配器从可信身份上下文中解析身份。

## 7. production 环境保护

`AUTH_PROVIDER=development` 只能在 development / test 环境使用。

如果 `NODE_ENV=production` 且 `AUTH_PROVIDER=development`：

- 应用启动失败；
- 不允许请求通过 `x-dev-user` 伪造身份；
- 不自动回退匿名用户；
- 不使用默认管理员用户。

如果配置为尚未实现的 provider，例如 `baidu-sso`：

- 启动失败；
- 不自动回退 development。

## 8. User 数据库映射

认证流程：

1. Adapter 提取 `AuthenticatedIdentity`；
2. AuthService 查询数据库 User；
3. development 当前使用 username 查询；
4. 未来 Baidu SSO 优先使用 externalId 查询；
5. User 存在且 ACTIVE 时映射为 `CurrentUser`。

本阶段不自动创建 User，不自动同步用户，不更新 `lastLoginAt`。

## 9. User 状态错误语义

状态处理：

- User 不存在或已软删除：`UNAUTHORIZED`；
- User `status=DISABLED`：`FORBIDDEN`；
- User `status=LOCKED`：`FORBIDDEN`；
- User `status=ACTIVE`：认证成功。

对客户端不暴露数据库查询细节。

## 10. AuthGuard 只认证、不授权

`AuthenticationGuard` 只负责：

- 判断是否为 Public 路由；
- 调用 AuthIdentityProvider；
- 调用 AuthService；
- 将 `CurrentUser` 挂载到 request；
- 抛出统一认证异常。

它不计算 Role、Permission，不判断接口所需权限。

## 11. @CurrentUser()

`@CurrentUser()` 从 request 中读取已解析的 `CurrentUser`。

它不查询数据库，不解析 Header。

如果 request 中没有 CurrentUser，返回统一认证错误，而不是返回 undefined。

## 12. @Public()

`@Public()` 表示跳过当前身份认证。

本阶段它只代表跳过认证，不代表未来权限 Guard 中的任意逻辑。

AuthGuard 通过 metadata 判断 Public 路由，不使用 URL 字符串硬编码。

## 13. /auth/me

接口：

- `GET /api/v1/auth/me`

该接口必须认证。

返回 `CurrentUser`，不返回 email、phone、employeeNumber、Role、Permission、UserRole、Token、Cookie、Session、SSO Ticket 或 password。

本阶段不实现：

- `POST /login`
- `POST /logout`
- `POST /refresh`
- `GET /permissions`
- `GET /roles`

## 14. 暂时 Public 的现有业务 API

为避免本阶段突然改变 Stage 1-22 已有 API 的调用方式，现有业务 Controller 暂时标记为 Public。

暂时 Public 的模块：

- Health
- System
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

当前受认证保护的接口：

- `GET /api/v1/auth/me`

后续 Permission Guard 阶段再逐步收紧业务 API。

## 15. 日志脱敏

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

username / externalId 使用 SHA-256 摘要截断后记录为：

- `usernameHash`
- `externalIdHash`

## 16. 不更新 lastLoginAt

本阶段认证只解析当前用户，不更新 `lastLoginAt`。

登录时间更新应由未来真实认证模块负责。

## 17. 当前未实现 JWT

本阶段未安装 JWT 依赖，未签发 JWT，未校验 JWT，未实现 Refresh Token。

## 18. 当前未实现百度 SSO

本阶段只预留 `baidu-sso` provider 名称，不实现真实百度 SSO。

未来接入百度 SSO 时，应新增 `BaiduSsoAuthAdapter`，实现 `AuthIdentityProvider` 接口。

## 19. 未来 BaiduSsoAuthAdapter 替换边界

未来 Baidu SSO 接入应限制在 Auth Adapter 边界内。

预期替换点：

- 新增 BaiduSsoAuthAdapter；
- 更新 AuthModule provider 选择；
- 使用 externalId 映射数据库 User；
- 不大规模修改 Controller、Service、User、UserRole 或 Permission 模块。

## 20. 当前未实现 Permission Guard

本阶段不实现：

- Permission Guard；
- Permission Decorator；
- 当前用户最终权限计算；
- ResourcePermission；
- UserRole / RolePermission 展开计算。

权限拦截应作为后续独立阶段开发。
