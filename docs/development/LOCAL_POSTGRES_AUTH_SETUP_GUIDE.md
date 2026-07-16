# Local PostgreSQL Auth Setup Guide

## 1. 目标

本文用于在本机开发环境完成企业知识工作台开发认证联调，包括 Migration、Seed、后端启动、前端 API 模式和 `/auth/me` 验证。

本文不包含真实密码，不连接生产数据库。

## 2. PostgreSQL 要求

需要本机具备：

- PostgreSQL 服务。
- 可用于开发数据库的本地账号。
- 一个仅用于本项目开发的数据库。

建议数据库名：

```text
enterprise_knowledge_workbench_dev
```

## 3. 创建本地开发数据库

示例命令：

```bash
createdb enterprise_knowledge_workbench_dev
```

如果使用 `psql`：

```sql
CREATE DATABASE enterprise_knowledge_workbench_dev;
```

不要使用公司生产数据库或共享正式库。

## 4. 配置 backend/.env

在 `backend/.env` 中写入本机配置。

示例：

```env
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1
SERVICE_NAME=enterprise-knowledge-workbench-backend
SERVICE_VERSION=0.1.0
LOG_LEVEL=log
CORS_ORIGINS=http://localhost:5173
DATABASE_URL=postgresql://username:password@localhost:5432/enterprise_knowledge_workbench_dev?schema=public
AUTH_PROVIDER=development
```

注意：

- `backend/.env` 不要提交到 Git。
- 不要把 `DATABASE_URL` 写入前端 `.env`。
- 不要使用 `VITE_` 保存数据库密码。
- 不要在文档或报告中写入真实密码。

## 5. Migration

进入后端目录：

```bash
cd backend
pnpm db:generate
pnpm db:migrate:deploy
```

不得使用 `db push` 代替已提交 Migration。

默认不要执行 `prisma migrate reset`。只有在确认是本机专用开发库且无需保留数据时，才可以人工执行 reset。

## 6. Seed

执行：

```bash
pnpm db:seed
```

Seed 会写入：

- 63 个 Permission。
- 3 个系统角色：`system-admin`、`knowledge-admin`、`knowledge-user`。
- 6 个开发测试用户。
- RolePermission。
- UserRole。

## 7. Seed 幂等验证

连续执行两次：

```bash
pnpm db:seed
pnpm db:seed
```

预期：

- 两次都成功。
- 不产生重复 User。
- 不产生重复 Role。
- 不产生重复 Permission。
- 不产生重复 UserRole。
- 不产生重复 RolePermission。

## 8. 后端启动

```bash
pnpm start:dev
```

预期日志包含：

```text
Nest application successfully started
```

## 9. 前端 API 模式启动

前端 `.env.development` 或 `.env.local` 示例：

```env
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=http://localhost:3000/api/v1
VITE_AUTH_PROVIDER=development
VITE_DEV_USERNAME=dev-system-admin
```

启动：

```bash
pnpm dev
```

## 10. 开发用户列表

- `dev-system-admin`
- `dev-knowledge-admin`
- `dev-knowledge-user`
- `dev-no-permission`
- `dev-disabled-user`
- `dev-locked-user`

## 11. curl 验证

Public 接口：

```bash
curl -i http://localhost:3000/health
curl -i http://localhost:3000/api/v1/system/ping
```

缺少身份：

```bash
curl -i http://localhost:3000/api/v1/auth/me
```

有效身份：

```bash
curl -i -H "x-dev-user: dev-system-admin" http://localhost:3000/api/v1/auth/me
curl -i -H "x-dev-user: dev-knowledge-admin" http://localhost:3000/api/v1/auth/me
curl -i -H "x-dev-user: dev-knowledge-user" http://localhost:3000/api/v1/auth/me
curl -i -H "x-dev-user: dev-no-permission" http://localhost:3000/api/v1/auth/me
```

禁用或锁定身份：

```bash
curl -i -H "x-dev-user: dev-disabled-user" http://localhost:3000/api/v1/auth/me
curl -i -H "x-dev-user: dev-locked-user" http://localhost:3000/api/v1/auth/me
```

未知身份：

```bash
curl -i -H "x-dev-user: unknown-user" http://localhost:3000/api/v1/auth/me
```

## 12. 常见 DATABASE_URL 错误

如果看到：

```text
Environment variable not found: DATABASE_URL.
```

说明后端运行环境没有读取到 `backend/.env` 或该文件没有配置 `DATABASE_URL`。

如果看到连接失败：

- 检查 PostgreSQL 服务是否运行。
- 检查数据库是否存在。
- 检查用户名、密码和端口。
- 确认没有连接生产数据库。

## 13. 生产安全提醒

- 前端 production 不发送 `x-dev-user`。
- 前端 production 不展示开发身份切换器。
- 后端 production 不允许 `AUTH_PROVIDER=development`。
- 不要把数据库密码、AccessKey、SecretKey、SSO Secret 放入任何 `VITE_` 变量。

