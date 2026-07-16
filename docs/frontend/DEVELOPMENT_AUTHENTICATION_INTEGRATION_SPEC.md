# Frontend Development Authentication Integration Spec

## 目标

阶段 26 在前端建立“开发阶段身份集成”能力，让知识工作台可以在不接真实百度 SSO、不实现登录页、不实现前端权限控制的前提下，提前适配后端 Stage 23-25 的身份基础能力。

本阶段只处理当前用户识别与 API 请求头透传，不处理权限判断、按钮显隐、路由守卫或真实登录。

后端当前由 `AuthenticationGuard` 识别开发请求头，前端通过统一 API Client 发送 `x-dev-user`，从而完成开发阶段身份声明。

## 运行模式

### localStorage 演示模式

当 `VITE_DATA_SOURCE=localStorage` 时：

- 前端不会调用 `/auth/me`。
- 不要求后端启动。
- 不要求开发身份头。
- 使用本地演示用户作为 `CurrentUser`。
- 保持原有前端演示、筛选、资料维护和 localStorage 数据能力。

### API 模式

当 `VITE_DATA_SOURCE=api` 时：

- 应用启动后调用 `${VITE_API_BASE_URL}/auth/me`。
- 请求会在非生产开发模式下附带 `x-dev-user`。
- 401 映射为 `unauthorized`。
- 403 映射为 `forbidden`。
- 网络错误映射为 `error`。
- 成功后只保存安全的 `CurrentUser` 字段。

## 环境变量

新增变量：

```env
VITE_AUTH_PROVIDER=development
VITE_DEV_USERNAME=dev-system-admin
```

说明：

- `VITE_AUTH_PROVIDER` 当前只支持 `development`。
- `VITE_DEV_USERNAME` 只用于开发身份模拟。
- `VITE_` 开头变量会暴露给浏览器，不能放入 SSO 密钥、Token、Cookie、数据库密码或对象存储密钥。

## 开发身份白名单

允许的开发用户：

- `dev-system-admin`
- `dev-knowledge-admin`
- `dev-knowledge-user`
- `dev-no-permission`
- `dev-disabled-user`
- `dev-locked-user`

拒绝：

- 任意 UUID 字符串
- role code
- permission code
- 未在白名单中的用户名

## 开发身份优先级

开发身份解析顺序：

1. URL 参数 `?devUser=...`
2. localStorage：`workbench.devAuth.username`
3. 环境变量：`VITE_DEV_USERNAME`

只有通过白名单校验的值才会被使用。

## 请求头规则

`x-dev-user` 只会在以下条件同时成立时发送：

- `VITE_DATA_SOURCE=api`
- `VITE_AUTH_PROVIDER=development`
- 非 production 环境
- 开发用户在白名单中

生产环境不会发送 `x-dev-user`，开发身份切换器也不会展示。

## CurrentUser 字段

前端只保留后端允许暴露的安全字段：

- `id`
- `externalId`
- `username`
- `displayName`
- `departmentId`
- `userType`
- `status`
- `isSystem`
- `authenticationSource`

前端不会保存：

- roles
- permissions
- token
- email
- phone
- employeeNumber
- session
- cookie
- SSO ticket

## Auth 状态

统一状态：

- `idle`
- `loading`
- `authenticated`
- `unauthorized`
- `forbidden`
- `error`

localStorage 模式默认进入 `authenticated`，API 模式启动时从 `idle/loading` 进入后续状态。

## 开发身份切换器

仅在非生产 development 模式展示。

能力：

- 选择白名单内的开发用户。
- 写入 `workbench.devAuth.username`。
- API 模式下重新请求 `/auth/me`。
- localStorage 模式下只更新本地开发身份状态，不阻塞演示。

## 与后端接口约定

API 模式下：

```http
GET /auth/me
x-dev-user: dev-system-admin
```

返回值由统一响应包装时，API Client 会读取 `data` 字段。

## 安全边界

本阶段没有实现：

- 真实百度 SSO
- JWT
- Session/Cookie 登录
- 登录页
- 权限按钮控制
- 前端路由权限
- Favorite / RecentUsage 的 userKey 迁移

这些能力属于后续阶段。

## 为什么不实现 JWT

当前正式身份来源将面向百度 SSO 或企业网关，开发阶段使用 `x-dev-user` 只是为了让前端可以调用已受保护的后端接口。提前实现 JWT 会制造一套未来可能废弃的认证体系，并增加密钥管理和安全边界复杂度。

## 为什么不实现真实登录

正式登录入口应由企业 SSO、网关或后端认证适配层统一负责。前端本阶段只维护“当前用户状态”和“开发身份切换”，不提供用户名密码、扫码、验证码、注册或退出登录能力。

## 未来百度 SSO 替换边界

未来接入百度 SSO 时，重点替换认证适配层：

- Auth Config 的 provider 配置。
- Development Identity Provider。
- Auth Service 与 `/auth/me` 的联调契约。
- API Client 的认证头提供逻辑。

页面组件、业务 Service、Repository、Product、KnowledgePackage、Search、Favorite、RecentUsage 不应大规模改写。
