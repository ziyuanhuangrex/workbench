# Authentication Development Guide

## 本地演示

默认使用 localStorage 演示模式：

```env
VITE_DATA_SOURCE=localStorage
VITE_AUTH_PROVIDER=development
VITE_DEV_USERNAME=dev-system-admin
```

该模式不依赖后端认证接口，适合前端演示和页面开发。

启动前端：

```bash
pnpm install
pnpm dev
```

## API 模式联调

切换 API 模式：

```env
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=/api/v1
VITE_AUTH_PROVIDER=development
VITE_DEV_USERNAME=dev-system-admin
```

启动后前端会请求：

```http
GET /api/v1/auth/me
```

并在开发环境附带：

```http
x-dev-user: dev-system-admin
```

启动后端：

```bash
cd backend
pnpm install
pnpm db:generate
pnpm start:dev
```

后端认证相关环境变量由后端 `.env` 或运行环境配置，前端不能保存后端密钥。

## 临时切换开发用户

方式一：页面右上角开发身份切换器。

方式二：URL 参数。

```text
?devUser=dev-knowledge-admin
```

方式三：localStorage。

```text
workbench.devAuth.username
```

优先级：

```text
URL devUser > localStorage > VITE_DEV_USERNAME
```

## 可用开发用户

| 用户名 | 用途 |
| --- | --- |
| `dev-system-admin` | 系统管理员演示 |
| `dev-knowledge-admin` | 知识管理员演示 |
| `dev-knowledge-user` | 普通知识用户演示 |
| `dev-no-permission` | 无权限场景演示 |
| `dev-disabled-user` | 禁用用户场景演示 |
| `dev-locked-user` | 锁定用户场景演示 |

## 错误状态

| 状态 | 来源 |
| --- | --- |
| `unauthorized` | `/auth/me` 返回 401 |
| `forbidden` | `/auth/me` 返回 403 |
| `error` | 网络错误、配置错误或未知错误 |

## 生产环境注意事项

- 生产环境不会发送 `x-dev-user`。
- 生产环境不会展示开发身份切换器。
- 不要把真实密钥写入任何 `VITE_` 环境变量。
- 真实百度 SSO、Session、Cookie、Token 都应由后端和网关处理。

## Seed 与 DATABASE_URL

如果需要验证后端开发用户和权限矩阵，需要配置后端 `DATABASE_URL` 后执行：

```bash
cd backend
pnpm db:seed
pnpm db:seed
```

第二次执行用于确认 Seed 幂等性。

如果没有配置 `DATABASE_URL`，Prisma 会报：

```text
Environment variable not found: DATABASE_URL.
```

这表示数据库环境未就绪，不代表前端认证集成代码失败。

## 401 与 403

401：

- 缺少开发身份。
- 开发身份无效。
- 后端无法识别当前身份。

403：

- 身份已识别，但账号被禁用或锁定。
- 身份已识别，但没有访问某个业务接口的权限。

前端不会把 403 当成退出登录处理。

## 恢复默认开发用户

可以删除 localStorage 中的：

```text
workbench.devAuth.username
```

然后刷新页面，系统会回退到 `VITE_DEV_USERNAME`。

## 常见联调问题

| 问题 | 处理方式 |
| --- | --- |
| `/auth/me` 返回 401 | 检查 `VITE_DATA_SOURCE=api`、`VITE_DEV_USERNAME` 和后端开发用户 Seed |
| `/auth/me` 返回 403 | 检查是否选择了 `dev-disabled-user` 或 `dev-locked-user` |
| 业务接口返回 403 | 当前用户可能没有该业务权限，切换到 `dev-system-admin` 验证 |
| 前端没有发送 `x-dev-user` | 检查是否为 production 构建或是否处于 localStorage 模式 |
| Seed 失败 | 检查后端 `DATABASE_URL` |

## 后续替换点

接入真实认证时，重点替换：

- `src/auth/authConfig.js`
- `src/auth/developmentIdentityProvider.js`
- `src/services/authService.js`
- `src/services/apiClient.js` 的认证头提供逻辑

页面侧不需要大规模重写。
