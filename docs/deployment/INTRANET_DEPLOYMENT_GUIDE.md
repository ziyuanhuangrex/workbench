# 企业知识工作台内网容器部署指南

## 1. 部署架构

浏览器只访问 Nginx：Nginx 提供 React 静态资源并将 `/api/` 反向代理到 NestJS；NestJS 连接 PostgreSQL，并把上传内容写入独立持久卷。Compose 内部网络连接服务，不使用固定容器 IP，也不向浏览器暴露 PostgreSQL 或 backend 端口。

## 2. 前置软件

- Docker Engine 24+ 或 Docker Desktop
- Docker Compose v2（使用 `docker compose`）
- 至少 4 GB 可用内存和满足数据库、上传文件增长的磁盘空间
- 可拉取 `node:22.14.0-bookworm-slim`、`nginx:1.27.4-alpine`、`postgres:16.8-alpine` 的镜像源；离线内网需预先导入这些镜像

## 3. 环境变量配置

在仓库根目录执行：

```bash
cp .env.docker.example .env.docker
```

必须替换 `POSTGRES_PASSWORD`，并让 `DATABASE_URL` 使用相同用户名、密码、数据库名。若密码含 URL 特殊字符，必须 URL 编码。`CORS_ORIGINS` 写浏览器实际访问的完整来源；不要使用 `*`。Compose 默认连接内置 `postgres`；要连接公司外部 PostgreSQL，只需把 `DATABASE_URL` 改为外部地址，内置数据库仍可保留或使用部署覆盖文件禁用。

`VITE_*` 是构建时变量，会进入浏览器产物，只能放公开配置，不能放数据库地址、密码或 token。后端 `DATABASE_URL`、上传限制、CORS 等是运行时变量。前端固定使用相对路径 `/api/v1`。

`PORT=3000`、`API_PREFIX=api/v1`、`VITE_API_BASE_URL=/api/v1` 是 Nginx 与 backend 的内部契约，除非同步修改 Nginx 配置，否则不要单独改变。`FILE_STORAGE_LOCAL_ROOT` 同时用于容器环境和 volume 挂载目标，Compose 会保持两者一致。

当前 `AUTH_PROVIDER=development` 仅供现阶段受控开发/验收环境，`x-dev-user` 不是公司 SSO，也不应直接作为最终生产认证。接入真实内网前应完成正式 SSO 方案和边界访问控制。

## 4. 检查配置与构建

启动或执行 migration 前，先在 backend 目录运行不连接数据库、不监听端口的配置自检：

```bash
cd backend
pnpm config:check
cd ..
```

自检只输出环境、端口、API prefix、CORS origin 数量、storage driver 和 auth provider，不输出 DATABASE_URL、密码或上传根目录。production 必须显式提供 PostgreSQL DATABASE_URL、CORS origins 和安全存储目录；示例占位凭据、危险宽路径、非法 origin 及 development auth 会阻止通过。当前代码尚未实现可用的 `baidu-sso` adapter，因此生产部署仍需先完成正式认证集成；不要为了绕过检查把 development auth 暴露到不受控网络。

所有 Compose 命令显式读取环境文件：

```bash
docker compose --env-file .env.docker config
docker compose --env-file .env.docker build
```

镜像不会复制真实 `.env` 或现有上传目录。前端最终镜像仅包含 `dist` 和 Nginx 配置；后端最终镜像保留运行依赖、编译产物、Prisma schema/migrations 和迁移 CLI。

## 5. 首次启动

推荐按顺序执行：

```bash
docker compose --env-file .env.docker up -d postgres
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker run --rm backend pnpm prisma migrate deploy
docker compose --env-file .env.docker up -d
docker compose --env-file .env.docker ps
```

不要使用 `migrate dev`、`migrate reset` 或 `db push`。普通 backend 启动不自动迁移或 seed。

## 6. Migration

首次部署和每次包含新 migration 的版本升级，在启动业务流量前执行：

```bash
docker compose --env-file .env.docker run --rm backend pnpm prisma migrate deploy
```

失败时停止发布，查看 backend/PostgreSQL 日志和 `DATABASE_URL`，不要 reset 数据库。

## 7. Seed 说明

仅在首次初始化或明确需要同步开发管理员/权限基础数据时执行：

```bash
docker compose --env-file .env.docker run --rm backend pnpm db:seed
```

seed 不在容器启动链中自动运行。执行前应了解 seed 的幂等性和目标环境，不要用它替代 migration。

## 8. 健康检查

- PostgreSQL：`pg_isready`
- backend 存活：`GET /health`，只返回服务基本状态
- backend 就绪：`GET /health/ready`，检查数据库但只返回 `status` 和 `timestamp`
- frontend：容器内 `GET /nginx-health`

```bash
docker compose --env-file .env.docker ps
curl -fsS http://127.0.0.1:${WEB_PORT:-8080}/nginx-health
curl -fsS http://127.0.0.1:${WEB_PORT:-8080}/health/ready
```

健康响应不包含 DATABASE_URL、密码、token、存储路径、stack trace 或内部配置。

## 9. 登录和基础验证

浏览器打开 `http://部署主机:WEB_PORT`。验证登录身份初始化、知识包加载、搜索、详情、文件预览/下载和维护页权限。开发认证仍通过受控的开发用户头工作；正式内网发布前必须结合网络边界和未来 SSO 计划评估。

## 10. 上传文件持久化

backend 将 `FILE_STORAGE_LOCAL_ROOT=/app/var/uploads` 挂载到命名卷 `uploaded_files`。重建或重启 backend 不删除文件。数据库中的 FileVersion 与文件卷共同构成完整文件状态；不要单独复制其中一项作为完整备份。

## 11. PostgreSQL 数据持久化

PostgreSQL 数据目录使用命名卷 `postgres_data`。以下命令正常停止且保留数据：

```bash
docker compose --env-file .env.docker down
```

升级镜像、重启服务或普通维护都不应删除 volume。

## 12. 数据库和文件联合备份

在一致的维护窗口中先暂停写入，再同时备份：

1. 使用 `pg_dump` 对 PostgreSQL 做逻辑备份并校验可恢复性。
2. 对 `uploaded_files` 卷做文件级快照或归档。
3. 为两份备份记录相同时间点、应用版本和 migration 状态。
4. 恢复时先恢复数据库和文件卷，再执行只向前的 `migrate deploy`，最后验证抽样文件。

本项目不包含自动备份系统，生产部署必须由公司基础设施提供备份、加密、保留与恢复演练。

## 13. 查看日志

```bash
docker compose --env-file .env.docker logs postgres
docker compose --env-file .env.docker logs backend
docker compose --env-file .env.docker logs frontend
docker compose --env-file .env.docker logs -f backend
```

检查日志中不得出现密码、DATABASE_URL、token、cookie、storageKey、服务器路径或完整敏感请求体。

## 14. 停止与重启

```bash
docker compose --env-file .env.docker down
docker compose --env-file .env.docker restart backend
docker compose --env-file .env.docker restart postgres
docker compose --env-file .env.docker ps
```

Node 启用了 shutdown hooks；Docker 的 SIGTERM 会触发 Nest/Prisma 正常关闭。

## 15. 更新版本流程

1. 备份数据库与上传卷。
2. 拉取/导入待发布代码或镜像，并核对环境文件未被覆盖。
3. `docker compose --env-file .env.docker build`。
4. `docker compose --env-file .env.docker run --rm backend pnpm prisma migrate deploy`。
5. `docker compose --env-file .env.docker up -d`。
6. 检查健康、日志并执行核心业务冒烟测试。

## 16. 回滚基本思路

应用镜像可回退到上一个已验证版本并重新 `up -d`。数据库 migration 默认只向前，不应通过 reset 或手工删除 `_prisma_migrations` 回滚。若新版本发生不可兼容数据变更，应使用预先设计的兼容 migration 或在维护窗口按已验证方案恢复数据库和文件联合备份。

## 17. PostgreSQL 连接失败

- 检查 `docker compose ... ps` 与 `logs postgres`。
- 确认 `DATABASE_URL` 主机为 `postgres`（内置数据库）而不是 `localhost`。
- 确认用户名、密码、数据库名一致，特殊字符已经 URL 编码。
- 外部 PostgreSQL 需确认容器网络到目标地址的路由、防火墙和 `pg_hba.conf`。
- 就绪端点返回 503 时不要绕过健康检查启动业务流量。

## 18. Nginx 502

先检查 backend 是否 healthy，再查看 frontend/backend 日志。确认 backend 监听 3000、Compose 服务名仍为 `backend`，并确认请求是 `/api/...`。稳定错误页不会显示内部路径；真正原因需从受控容器日志排查。

## 19. 前端刷新 404

当前 Nginx 使用 `try_files $uri $uri/ /index.html`。若仍出现 404，确认请求到达本项目 Nginx、配置未被外层代理覆盖，并确认 `index.html` 存在于 `/usr/share/nginx/html`。

## 20. 上传失败

- 核对 Nginx `client_max_body_size 55m` 与 `FILE_UPLOAD_MAX_SIZE_BYTES`。
- 检查 MIME/扩展名白名单。
- 检查 `uploaded_files` 卷空间和挂载状态。入口脚本仅为该挂载目录设置 node 用户所有权。
- 检查 120 秒代理超时是否满足内网链路；需要提高时同步评估资源占用。
- 不要把主机个人绝对路径写入 `FILE_STORAGE_LOCAL_ROOT`。

## 21. 权限问题

backend 应用最终由非 root 的 `node` 用户运行。若上传卷权限异常，重建/启动容器时入口脚本会校正指定上传目录。不要为了绕过问题长期以 root 运行应用。资料维护、操作日志等业务权限仍由后端 PermissionGuard 决定，前端隐藏入口不是安全边界。

## 22. Volume 删除警告

```bash
docker compose --env-file .env.docker down -v
```

**危险：该命令会删除 Compose 管理的 PostgreSQL 数据和上传文件卷，不应用于正常停止、升级或重启。只有在明确要销毁环境、已经确认联合备份且核对项目名后才可执行。**

## 23. 当前开发认证与未来 SSO

当前 development provider 是开发兼容机制，适合受控测试，不提供最终公司身份保证。Stage 43 不接入 SSO。未来应由公司身份平台完成登录、会话/令牌校验、用户映射、登出与代理信任边界，并在切换前关闭开发身份头。

## 24. 本机人工验收清单

依次完成：复制并修改 `.env.docker`；config；build；启动 PostgreSQL；migration；按需 seed；启动全部服务；检查三个容器健康；浏览器打开工作台并登录；加载/搜索/打开知识包；预览和下载文件；上传测试文件；重启 backend 后确认文件仍存在；重启 postgres 后确认数据仍存在；检查 `/api` 代理；刷新前端路由；检查日志无密钥泄漏。
