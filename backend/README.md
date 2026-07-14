# Enterprise Knowledge Workbench Backend

企业知识工作台后端阶段 2 最小 NestJS 骨架。

## 技术栈

- Node.js + TypeScript
- NestJS
- pnpm
- Jest

## 版本要求

- Node.js：建议 22 LTS 或当前项目验证版本 `v24.18.0`
- pnpm：建议 10+，当前项目验证版本 `11.7.0`

## 本地启动

```bash
cd backend
pnpm install
cp .env.example .env
pnpm start:dev
```

健康检查：

```bash
curl http://localhost:3000/health
```

预期返回：

```json
{
  "status": "ok",
  "service": "enterprise-knowledge-workbench-backend",
  "version": "0.1.0",
  "environment": "development",
  "timestamp": "2026-07-14T00:00:00.000Z"
}
```

## 常用命令

```bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm test:e2e
pnpm start
pnpm start:dev
```

## 环境变量

仅提交 `.env.example`。不要提交真实 `.env`。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `NODE_ENV` | `development` | 后端运行环境 |
| `PORT` | `3000` | 后端监听端口 |
| `API_PREFIX` | `api/v1` | 未来业务 API 全局前缀 |
| `SERVICE_NAME` | `enterprise-knowledge-workbench-backend` | 服务名称 |
| `SERVICE_VERSION` | `0.1.0` | 服务版本 |
| `LOG_LEVEL` | `log` | Nest Logger 日志级别，可选 `error`、`warn`、`log`、`debug`、`verbose` |
| `CORS_ORIGINS` | `http://localhost:5173` | 允许访问来源，多个来源用逗号分隔 |

后端环境变量不得使用 `VITE_` 前缀。数据库密码、对象存储 AccessKey/SecretKey、SSO 密钥等只能由后端运行环境提供，不得提交到仓库。

## 当前阶段未实现

- 数据库连接
- ORM
- 数据库迁移
- 登录认证
- JWT / Session
- 百度 SSO
- 文件上传、下载、预览
- 对象存储
- 业务 API
- 审计日志业务
- Docker / Kubernetes / Nginx 配置

## 适配层职责

- `src/adapters/auth`：未来承载本地认证、百度 SSO、网关身份透传等适配。
- `src/adapters/database`：未来承载内部关系型数据库连接与持久化。
- `src/adapters/storage`：未来承载内部对象存储、临时上传凭证和临时访问 URL。
- `src/adapters/logging`：未来承载内部日志平台适配。

## 部署说明

本后端是普通 Node.js 服务，不依赖 Vercel Serverless Function、Vercel KV、Vercel Blob 或其他 Vercel 特有能力。未来可部署到公司内网、Linux 服务、Nginx 反向代理、Docker 或 Kubernetes。
