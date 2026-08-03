# Stage 52：非 Docker 原生内网部署基础报告

## 1. 从 Docker 切换到原生部署的原因

项目当前首选目标环境已明确为 Linux 内网服务器 + PostgreSQL + Node.js + systemd + Nginx。原生路线更符合目标运维方式，也便于使用公司已有数据库、证书、网络策略、journald 和 systemd。Stage 43 的 Dockerfile、Compose、容器 Nginx 与报告均保留为备选，本阶段未删除、回滚或修改它们。

## 2. 项目真实构建和启动信息

- 前端根目录使用 Vite 8.1.3，`pnpm run build` 输出 `dist/`。
- 后端使用 NestJS 11、Prisma 6.19.3；`pnpm build` 输出 `backend/dist/main.js`，`pnpm start` 实际执行 `node dist/main.js`。
- 锁文件与原 Stage 43 构建基础采用 pnpm 11.13.0；Vite 当前引擎要求 Node `^20.19.0 || >=22.12.0`，建议服务器采用 Node 22.x LTS。当前验证机实际为 Node 24.18.0、pnpm 11.13.0。
- 后端默认端口 3000、API prefix `api/v1`。
- `/health` 是公开 liveness；`/health/ready` 检查数据库并作为 readiness。
- 前端生产构建使用 root-relative `/api/v1`，产物由 Nginx直接提供，不使用 `vite preview`。

## 3. 推荐目录结构

采用 `/opt/enterprise-knowledge-workbench/releases/<release-id>`、`current` 软链接、`/etc/enterprise-knowledge-workbench/{backend,frontend}.env` 与 `/var/lib/enterprise-knowledge-workbench/uploads`。应用 release、环境配置、上传持久数据及 PostgreSQL 数据相互分离。上传不放进 release，数据库不放在源码目录；没有使用 `/`、HOME 或 `/tmp` 作为持久路径。本阶段未在开发机创建这些系统目录。

## 4. Linux 运行用户和权限

systemd 使用专用 `knowledge-workbench` 用户和组，不以 root 运行 Node，也不授予 sudo。运行用户只需读取 current release 和环境文件、写 uploads、连接 PostgreSQL、监听本地 3000。release 由部署管理员写入且运行用户只读；环境文件建议 `0640`；uploads 建议运行用户所有、`0750`。NestJS端口只应在本机代理边界可达，Nginx是内网入口。

## 5. systemd unit 设计

新增 `deploy/systemd/enterprise-knowledge-workbench-backend.service`：

- WorkingDirectory 指向真实 `current/backend`；
- EnvironmentFile 指向 `/etc/.../backend.env`；
- ExecStart 指向真实 `backend/dist/main.js`；
- ExecStartPre 执行安全、无数据库连接的 `pnpm config:check`；
- migration 和 seed 均不在重启路径；
- journald、SIGTERM、30 秒停止超时、失败重启；
- `NoNewPrivileges`、`PrivateTmp`、`ProtectSystem=strict`、`ProtectHome`、`UMask=0027`；
- 仅 uploads 通过 `ReadWritePaths` 开放写入。

unit 没有数据库密码。真实 Linux 上需确认 systemd 环境能够通过 `/usr/bin/env` 找到 pnpm；否则由运维替换为审核后的绝对路径。

## 6. Nginx 静态文件与反向代理设计

新增 `deploy/nginx/enterprise-knowledge-workbench.conf`，root 指向 `current/dist`；SPA 使用 `try_files ... /index.html`；hash assets 一年 immutable 缓存，index no-cache。`/api/v1/` 代理到 `127.0.0.1:3000`，`proxy_pass` 无尾部路径，因此 prefix 不被误删。转发 Host、真实 IP、X-Forwarded-* 与 X-Request-Id。API/健康响应 no-store，上传关闭 request buffering，上传下载超时 300 秒，Nginx 55 MiB 上限覆盖后端 50 MiB 上限。

上传目录没有 alias、目录浏览或真实路径暴露。配置加入保守安全响应头，没有未经验证的严格 CSP。受控 demo 提供 allow/deny 注释示例但没有真实公司网段。HTTPS证书和 TLS 均留给公司运维，没有伪造证书路径。

## 7. demo 与 production 配置隔离

`deploy/env/` 包含独立 backend/frontend demo 和 production 模板：

- demo 明确 `NODE_ENV=development`、development auth，仅用于受网络 allowlist 保护的授权验收，不称作 production；
- production 使用 `NODE_ENV=production` 和 `baidu-sso`，Stage 50 继续禁止 development auth；
- Stage 51 的 Baidu adapter 尚未验证真实 SSO，仍始终 fail-closed，所以 production 模板可通过配置自检但正式认证不可用；
- 前端已允许选择 `baidu-sso` 配置但不会发送 development Header，也没有伪造 SSO Token 流程；
- 模板只有明显占位值，不含真实公司地址、密码、Token、clientId 或证书。

环境文件建议部署管理员可写、运行用户可读、其他用户不可读，真实文件不得提交 Git。

## 8. PostgreSQL连接和 migration 流程

支持同机 PostgreSQL 和公司独立 PostgreSQL：前者建议只监听 loopback，后者通过数据库 ACL/防火墙只允许应用服务器。两者都使用最小权限应用账号且不在仓库保存密码。migration 前必须确认可恢复备份，发布只执行 `pnpm prisma migrate deploy`；明确禁止 `migrate dev`、`db push`、`migrate reset`。seed 不在自动发布或 systemd；受控演示首次初始化是否 seed 由部署人员显式审核决定。

## 9. 上传文件持久化与备份

本地 storage driver 使用 `/var/lib/enterprise-knowledge-workbench/uploads`，与 release/current 分离，systemd 只为该目录开放写权限。配置检查继续拒绝 `/` 和 HOME 根等危险路径。PostgreSQL 的 FileVersion 元数据与上传内容必须按一致时间点分别备份并联合恢复；本阶段没有创建、移动或删除上传文件。

## 10. 发布流程

新增严格模式 `preflight.sh` 和 `release.sh`。preflight 是只读检查，核验运行用户、固定目录、环境可读性及 Node/pnpm/curl。release 要求明确源码目录、严格 release ID 和 `DB_BACKUP_CONFIRMED=yes`，然后安装锁定依赖、前后端测试/构建、Prisma generate、配置检查、`migrate deploy`、切换 current、重启 systemd，并检查 systemd active、readiness、Nginx配置、首页和健康接口。失败即停止。

脚本没有 `rm -rf` 或宽范围删除，不处理上传、数据库、环境文件，不自动 seed。它是服务器端模板，本阶段没有执行会改变服务器状态的部分。

## 11. 回滚流程

`rollback.sh` 只接受严格 release ID，验证目标已有前后端构建产物，切换 current 并重启/检查。它不会执行 destructive migration rollback，并明确警告：若新 schema 与旧代码不兼容，代码回滚不足，必须使用人工审核的数据库恢复或前向修复方案。

## 12. 健康检查

复用既有接口，没有新增重复实现：`/health` 判断进程存活，`/health/ready` 判断数据库依赖。发布后还必须检查 systemd active、Nginx `-t`、前端首页和 API 请求。健康响应保持最小字段，不泄露连接串、路径或堆栈。

## 13. 安全措施

- 专用无 sudo 用户、非特权端口、Nginx单一入口；
- secrets 与源码分离，Vite只接收公开构建变量；
- production development auth 继续 fail-closed；
- 未验证的 Baidu SSO 不会认证成功；
- systemd 文件系统最小写权限和 no-new-privileges；
- Nginx no-store、上传限制、无上传目录暴露；
- 锁文件安装、配置自检、测试、备份门槛、受控 migration、健康检查；
- 脚本固定应用根并验证 release ID，无宽范围删除；
- demo 必须额外使用防火墙、allowlist 或网络策略隔离。

## 14. Stage 43 保留方式

已有 Dockerfile、Compose、`nginx/default.conf`、Stage 43 指南与报告均保持原状，作为备选容器路线。Stage 52 使用独立 `deploy/systemd`、`deploy/nginx`、`deploy/env`、`deploy/scripts` 和原生指南，没有修改 Docker 文件来冒充完成。

## 15. 修改文件清单

- `src/config/runtimeConfigValidation.js`
- `src/config/runtimeConfigValidation.test.js`
- `src/auth/authConfig.js`
- `src/auth/authConfig.test.js`

这些最小前端配置变更使 production 模板能够表达 Stage 51 已知的 `baidu-sso` provider，同时保持 development Header 禁用；没有实现或伪造真实 SSO。

## 16. 新增文件清单

- `deploy/systemd/enterprise-knowledge-workbench-backend.service`
- `deploy/nginx/enterprise-knowledge-workbench.conf`
- `deploy/env/backend.demo.env.example`
- `deploy/env/backend.production.env.example`
- `deploy/env/frontend.demo.env.example`
- `deploy/env/frontend.production.env.example`
- `deploy/scripts/preflight.sh`
- `deploy/scripts/release.sh`
- `deploy/scripts/rollback.sh`
- `docs/deployment/NATIVE_LINUX_DEPLOYMENT_GUIDE.md`
- `docs/reports/stages/stage-50-59/STAGE_52_NATIVE_LINUX_DEPLOYMENT_FOUNDATION_REPORT.md`

## 17. 所有测试和静态检查的真实结果

执行日期：2026-07-23。

| 命令 | 结果 |
| --- | --- |
| `pnpm test`（frontend） | 通过：135 tests |
| production变量下 `pnpm run build`（frontend） | 通过：120 modules，生成 `dist` |
| `pnpm test --runInBand`（backend） | 通过：45 suites，401 tests |
| `pnpm build`（backend） | 通过 |
| `pnpm typecheck`（backend） | 通过 |
| `pnpm lint`（backend） | 通过 |
| `pnpm config:check`（默认 development） | 通过 |
| 安全临时 production变量下 `pnpm config:check` | 通过，摘要为 production/3000/api-v1/1 origin/baidu-sso/local，未输出 DATABASE_URL |
| `bash -n deploy/scripts/*.sh` | 通过 |
| `git diff --check` | 通过 |
| secrets模式检查 | 通过：未发现私钥、AWS key模式或硬编码 actual/secret DATABASE_URL |
| 危险删除检查 | 通过：deploy 和原生指南未发现 `rm -rf` |

实际检查到当前环境没有 `shellcheck`、`systemd-analyze` 或 `nginx` 可执行文件，因此对应检查未执行。没有运行 Docker。

## 18. 未执行或失败的验证

- `shellcheck`：工具不存在，未执行；
- `systemd-analyze verify`：工具不存在，命令返回 127，未执行 unit 语义验证；
- `nginx -t`：工具不存在，未执行真实 Nginx解析检查；
- preflight/release/rollback 的服务器变更路径：按要求没有在开发机执行；
- PostgreSQL migration：本阶段不连接或修改数据库，没有执行；
- systemd、Nginx、专用用户、目录权限、网络 allowlist、HTTPS：只能在目标 Linux 由运维执行；
- 正式百度 SSO：仍未接入，production正式认证不可用。

## 19. 在真实 Linux 服务器上仍需执行的步骤

1. 运维确认 Node/pnpm/Nginx/PostgreSQL版本及系统容量；
2. 创建无登录、无 sudo 的 `knowledge-workbench` 用户组；
3. 创建固定 `/opt`、`/etc`、`/var/lib` 目录并设置最小权限；
4. 从对应模板创建真实环境文件并运行 config:check；
5. demo 配置防火墙或 Nginx allowlist，正式环境完成域名、HTTPS和网络审批；
6. 审核并用 `systemd-analyze verify` 验证 unit，确认 pnpm绝对路径；
7. 用 `nginx -t` 验证替换占位符后的配置；
8. 建立并验证 PostgreSQL 备份，执行 `prisma migrate deploy`；
9. 安装并启动 systemd/Nginx，检查 liveness、readiness、首页和 API；
10. 分别配置数据库与 uploads 的一致性备份和恢复演练；
11. 受控 demo 完成人员授权；正式上线前完成真实百度 SSO adapter 和安全验收；
12. 演练上一 release 代码回滚，并单独评审 migration不兼容时的数据库恢复计划。

## 20. 已知限制

- 当前 Baidu SSO adapter 始终 fail-closed，正式生产不可用；
- systemd 和 Nginx模板尚未在目标发行版及真实路径验证；
- release脚本依赖服务器运维具有 systemctl/nginx和 release目录权限；
- 环境文件通过 shell `source`，必须由可信部署管理员维护为严格 KEY=value 格式；
- 脚本不自动清理旧 release，避免危险删除，磁盘保留策略需运维人工制定；
- 本地文件存储仍是单机模型，扩容、多节点和对象存储不在本阶段；
- HTTPS参数、公司网络、数据库服务和备份平台必须由运维提供；
- 代码回滚不等于数据库 schema 回滚。

## 21. 是否建议进入 Stage 53

Stage 52 的可审查原生部署基础、配置隔离、脚本模板和文档已经完成，所有当前环境可执行的应用测试、构建与静态检查通过。但它尚未在真实 Linux 上通过 systemd/Nginx检查和部署演练，且正式百度 SSO仍是正式上线阻塞项。

**结论：Stage 52 条件通过，仍有非阻塞的真实 Linux 模板验证事项；可以进入不依赖正式上线的 Stage 53，但不得据此宣称已部署或正式生产可用。**
