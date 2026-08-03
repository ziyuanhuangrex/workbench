# Stage 43 内网部署与容器化基础报告

## 1. Stage 目标

建立可迁入公司内网的 React/Nginx、NestJS、PostgreSQL 三服务容器部署基础，提供数据库与上传文件持久化、健康检查、生产环境变量模板、部署/排障文档和可执行范围内验证，不操作真实公司服务器。

## 2. 开发前部署状态

项目已有标准 Vite 构建、NestJS 生产启动命令、Prisma `migrate deploy`、公开 `/health` 存活接口、PostgreSQL Prisma schema、本地文件存储适配器和相对 `/api/v1` 前端 API 配置；没有 Dockerfile、Compose、Nginx 配置或专用 Docker 环境模板。上传根目录已支持 `FILE_STORAGE_LOCAL_ROOT`，默认 `./var/uploads`。当前工作区包含 Stage 39–42 既有修改，本阶段未覆盖或回滚。

## 3. 部署架构

浏览器只连接 frontend Nginx；Nginx 托管 React 并代理 `/api/`；backend 连接 PostgreSQL 并写入上传卷。三服务通过 `workbench_internal` bridge network 以服务名通信，不写死容器 IP。PostgreSQL 和 backend 端口不公开到宿主机，只有 frontend 映射 `WEB_PORT`。

## 4. 后端 Dockerfile

`backend/Dockerfile` 使用 Node 22.14.0 slim 多阶段构建和 pnpm 11.13.0：冻结锁文件安装、生成 Prisma Client、Nest 编译；运行层保留生产运行依赖、dist、schema、migration 和 Prisma CLI，不复制 `.env` 或已有上传文件。应用经入口脚本校正上传卷权限后以非 root `node` 用户运行。Nest 启用 shutdown hooks，接收 SIGTERM 时关闭 Prisma 连接。

## 5. 前端 Dockerfile

`Dockerfile.frontend` 在 Node 构建层使用冻结锁文件执行 Vite build，生产层仅使用 Nginx 1.27.4 Alpine 和 dist。构建默认 `VITE_DATA_SOURCE=api`、`VITE_FILE_UPLOAD_MODE=api`、`VITE_API_BASE_URL=/api/v1`，不包含源码、开发依赖或服务器秘密。

## 6. Nginx 配置

`nginx/default.conf` 提供 SPA fallback、静态 hash 资源一年 immutable 缓存、index 禁止长期缓存、API no-store、55 MB 上传限制、120 秒上传/下载代理超时、请求流式转发，以及 Host、真实 IP、Forwarded、Authorization、Cookie、request ID 头传递。关闭版本显示；502/503/504 被拦截为不含内部路径的稳定文本。

## 7. Docker Compose

`docker-compose.yml` 包含 `postgres`、`backend`、`frontend`，分别通过数据库、就绪端点、Nginx 本地端点健康检查。backend 等待数据库健康，frontend 等待 backend 健康。配置允许 `DATABASE_URL` 指向公司外部 PostgreSQL；未写死真实密码或公司地址。普通启动不会自动 migration 或 seed。

## 8. PostgreSQL 持久化

固定兼容版本 `postgres:16.8-alpine`，数据写入命名卷 `postgres_data`。`docker compose down` 保留数据；`down -v` 的破坏性影响已在文档显著警告。数据库未映射宿主端口，不会直接暴露给浏览器。

## 9. 上传文件持久化

`FILE_STORAGE_LOCAL_ROOT` 默认 `/app/var/uploads`，Compose 把同一目标挂载到命名卷 `uploaded_files`。镜像构建上下文排除真实上传内容；容器重建后文件保留。文档明确数据库 FileVersion 和上传卷必须同时间点联合备份/恢复。未引入对象存储。

## 10. 环境变量设计

`.env.docker.example` 使用安全占位值，整理 PostgreSQL、DATABASE_URL、NODE_ENV、PORT、API_PREFIX、Web 端口、CORS、认证 provider、日志、上传根目录/大小/类型/TTL 和前端公开构建变量。`.env.docker` 已加入 gitignore。VITE 变量明确为构建时公开值，DATABASE_URL 等只进入 backend 运行环境。

## 11. 健康检查

保留 `/health` 存活接口，新增公开 `/health/ready` 数据库就绪接口。就绪响应只包含 `status`、`timestamp`，数据库不可用返回 503，不包含连接串、密码、路径、错误栈或基础设施详情。单元测试覆盖成功和失败状态及字段白名单。

## 12. CORS 和反向代理

前端仅使用相对 `/api/v1`，生产不依赖 Vite proxy。CORS 继续由 `CORS_ORIGINS` 明确配置，credentials 为 false，没有生产任意来源加凭据。Nest Express 信任一层受控代理；Nginx 转发 Forwarded、认证、Cookie 和 request ID，不改变上传请求。内部 PORT/API_PREFIX 与代理契约已在文档说明需同步修改。

## 13. Vercel 依赖检查

定向搜索未发现 `vercel.json`、vercel.app 硬编码、Vercel Function、KV、Blob、Analytics、`@vercel/*` 或专有 runtime/rewrite。现有文档中的 Vercel 文字只是静态部署能力说明。内网方案不依赖 Vercel；没有删除既有演示说明。

## 14. 安全检查

- Dockerfile/.dockerignore 不复制真实 `.env`、上传内容或构建缓存。
- 生产应用进程非 root，PostgreSQL/backend 不映射外部端口。
- 密码必须由 `.env.docker` 提供，模板只有显式替换占位值。
- API 禁止静态缓存，Nginx 隐藏版本和内部 502 路径。
- 健康响应不泄密；不自动 seed，不使用 reset/db push/migrate dev。
- development 认证被明确标记为受控验收兼容，不是最终 SSO。

## 15. 部署文档

新增 `docs/deployment/INTRANET_DEPLOYMENT_GUIDE.md`，涵盖架构、软件、变量、构建、首次启动、migration、seed、健康、登录、两类持久化、联合备份、日志、停止/重启、升级、回滚、PostgreSQL/Nginx/刷新/上传/权限排障、volume 删除警告和未来 SSO。文档服务名、路径与 Compose 一致。

## 16. 后端测试

- `pnpm db:generate`：通过，Prisma Client 6.19.3 成功生成；仅有 package.json Prisma 配置未来弃用提示。
- `pnpm build`：通过。
- `pnpm typecheck`：通过。
- `pnpm lint`：通过。
- `pnpm test`：42/42 suites、375/375 tests 通过。
- 额外定向 `health.e2e-spec.ts`：未能执行，Supertest 需要监听本地端口，Codex 沙箱返回 `listen EPERM 0.0.0.0`；这是环境限制，不记录为通过。

## 17. 前端测试

- `pnpm test`：104/104 通过。
- `pnpm run build`：通过，Vite 转换 112 个模块并生成生产产物。

## 18. Docker 配置验证

未执行 `docker compose config`：当前环境没有 `docker` 命令（`command not found`）。Compose 文件已人工核对服务名、变量插值、健康依赖、网络和 volume，但不能把静态核对写成 Docker config 通过。

## 19. Docker 构建结果

未执行 `docker compose build`，因为当前环境没有 Docker CLI/daemon。镜像构建、容器启动、容器内 Prisma 二进制和 Nginx 配置加载仍需用户本机真实 Docker 验证。

## 20. 未执行验证

- Docker config/build/up/ps 和三个容器真实健康状态。
- `prisma migrate deploy`、按需 seed 和真实 PostgreSQL 数据持久化。
- 上传卷写入、backend 重建后文件存续和数据库/文件联合恢复。
- 浏览器登录、搜索、详情、下载/预览、上传、SPA 刷新和 Nginx 代理。
- 容器日志密钥检查与 SIGTERM 实际退出行为。
- health E2E（沙箱监听端口被禁止）。

## 21. 新增文件

- `.dockerignore`
- `.env.docker.example`
- `Dockerfile.frontend`
- `docker-compose.yml`
- `nginx/default.conf`
- `backend/.dockerignore`
- `backend/Dockerfile`
- `backend/docker-entrypoint.sh`
- `docs/deployment/INTRANET_DEPLOYMENT_GUIDE.md`
- `docs/reports/stages/stage-40-49/STAGE_43_INTRANET_CONTAINER_DEPLOYMENT_FOUNDATION_REPORT.md`

## 22. 修改文件

- `.gitignore`
- `backend/src/main.ts`
- `backend/src/bootstrap.ts`
- `backend/src/common/interceptors/success-response.interceptor.ts`
- `backend/src/modules/health/health.controller.ts`
- `backend/src/modules/health/health.module.ts`
- `backend/src/modules/health/health.service.ts`
- `backend/src/modules/health/health.service.spec.ts`
- `backend/test/health.e2e-spec.ts`

## 23. Schema、migration 和 seed 状态

Stage 43 未修改 Prisma schema、未创建或修改 migration、未修改 seed，也未执行数据库 reset、db push 或数据清理。Compose 只提供显式 `pnpm prisma migrate deploy` 和按需 `pnpm db:seed` 流程。工作区中既有 Stage 40 schema/migration/seed 状态保持不变。

## 24. 本机人工验收步骤

1. `cp .env.docker.example .env.docker`，设置安全测试密码并同步 DATABASE_URL。
2. `docker compose --env-file .env.docker config`。
3. `docker compose --env-file .env.docker build`。
4. `docker compose --env-file .env.docker up -d postgres` 并检查健康。
5. `docker compose --env-file .env.docker run --rm backend pnpm prisma migrate deploy`。
6. 按需 `docker compose --env-file .env.docker run --rm backend pnpm db:seed`。
7. `docker compose --env-file .env.docker up -d`，用 `ps` 和日志检查三服务。
8. 浏览器登录，加载/搜索/打开知识包，下载/预览并上传测试文件。
9. 重启 backend，确认文件仍存在；重启 postgres，确认数据仍存在。
10. 验证 `/api` 代理、路由刷新、健康端点和日志无密钥泄漏。

## 25. 已知限制

- 当前认证仍是 development provider，不是最终公司 SSO。
- 未配置 HTTPS、自动备份、集中日志/监控、对象存储或编排平台，均在本 Stage 范围外。
- Compose 内置 PostgreSQL 与外部数据库切换依赖运维提供正确网络和环境覆盖；默认 Compose 仍会启动内置 postgres。
- 上传文件为单节点本地 volume，不能直接横向扩展到多 backend 实例。
- Docker 与浏览器人工验收尚未执行。

## 26. 是否建议进入 Stage 44

部署结构、代码级健康检查、文档及非 Docker 验证已经完成，但 Docker CLI/daemon 不可用，镜像构建、Compose config、容器启动、migration 和持久化均尚未真实验证。这些属于进入下一阶段前应由用户本机完成的部署基础验收。

**Stage 43条件通过，仍有非阻塞问题。**
