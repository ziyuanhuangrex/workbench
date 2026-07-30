# Enterprise Knowledge Workbench 原生 Linux 部署指南

## 1. 适用范围与部署模式

本指南适用于 Linux + PostgreSQL + Node.js + systemd + Nginx 的非 Docker 原生部署。Stage 43 的 Dockerfile、Compose 和容器 Nginx 配置继续保留为备选路线；当前首选路线是本指南。本文不代表项目已部署到真实服务器。

部署分为两种互不混淆的模式：

- **受控内网演示**：在真实 SSO 尚未接入前用于验收，可使用 development auth。它不是正式生产认证，必须通过防火墙、Nginx allowlist 或公司网络策略仅开放给明确授权测试人员。不要把整个公司网络默认视为可信，也不要把该配置命名为 production。
- **正式生产**：必须使用 `NODE_ENV=production`，Stage 50 禁止 development auth。模板预留 `AUTH_PROVIDER=baidu-sso`，但 Stage 51 的 adapter 当前始终 fail-closed；在真实百度 SSO 协议、签名校验和身份映射完成前，正式上线仍被阻塞。不得绕过配置校验。

## 2. 推荐服务器与前置条件

建议使用受支持的企业 Linux、至少 2 CPU/4 GiB 内存并按文件规模规划独立持久存储。部署人员应预装并维护：

- Node.js 22.14.0 或与锁文件中 Vite 引擎要求兼容的更新 22.x LTS（当前 Vite 8.1.3 要求 Node `^20.19.0 || >=22.12.0`）；
- pnpm 11.13.0；
- Nginx；
- PostgreSQL（同机）或可访问的公司 PostgreSQL 服务；
- curl、systemd；
- 构建期间所需的编译工具。

Node、pnpm、Nginx 和 PostgreSQL 应由运维按公司标准安装，本仓库脚本不会安装或删除系统软件。

## 3. 真实构建与运行契约

- 前端：根目录 `pnpm run build`，产物为 `dist/`，由 Nginx直接提供；不得用 `vite preview` 作为生产服务器。
- 后端：`backend/pnpm build`，当前 Nest/TypeScript 构建结构的真实产物为 `backend/dist/src/main.js`；运行命令是 `node backend/dist/src/main.js`。
- 默认后端监听 `127.0.0.1` 可达的非特权端口 3000；Nginx代理 `/api/v1/`，`proxy_pass` 不带尾部路径，原始 `/api/v1/...` 不被改写。
- liveness：`GET /health`；readiness：`GET /health/ready`，后者检查数据库且只返回状态和时间。
- 前端构建使用 root-relative `VITE_API_BASE_URL=/api/v1`，不把服务器秘密写入 Vite bundle。

## 4. 目录结构、用户与权限

推荐固定结构：

```text
/opt/enterprise-knowledge-workbench/
  releases/<release-id>/          # 不可变应用 release
  current -> releases/<release-id>
/etc/enterprise-knowledge-workbench/
  backend.env                     # 运行时秘密
  frontend.env                    # 公开的构建时变量
/var/lib/enterprise-knowledge-workbench/
  uploads/                        # release 外的持久上传文件
```

PostgreSQL 数据目录由数据库服务管理，不能放在应用源码或 release 中。不得使用 `/`、HOME 根目录或 `/tmp` 保存持久上传文件。

由运维创建无 sudo 权限、不可交互登录的专用用户与组 `knowledge-workbench`。应用 release 应由部署管理员写入、运行用户只读；`backend.env` 建议 root/部署管理员可写、组为运行组、权限 `0640`；上传目录归运行用户和运行组所有、建议 `0750`。运行用户只需读取 current 和环境文件、写上传目录、连接 PostgreSQL、监听本地 3000 端口。Node 后端不得以 root 运行，3000 端口不得直接向内网开放。

本文只给出规划，不会在开发机创建 `/opt`、`/etc` 或 `/var/lib`。

Office preview 还需要独立目录：

```text
/var/cache/enterprise-knowledge-workbench/office-preview/
  home/                          # 受限 HOME
  xdg/                           # XDG/Fontconfig cache
  .conversion-*/                 # 活跃隔离转换目录
  <cache-key>.pdf                # 可重建派生 PDF
```

该根目录归 `knowledge-workbench:knowledge-workbench`、mode `0700`，必须与 release、uploads 和 backup 分离。systemd 只为 uploads 和该 cache 开放写权限。`deploy/tmpfiles/enterprise-knowledge-workbench-office-preview.conf` 清理超过 30 天的派生项并排除活跃 `.conversion-*` 工作区；安装策略前应按目标系统能力验证语法，不能假设所有 systemd 版本支持 `--dry-run`。

## 5. 环境配置

从 `deploy/env/` 选择对应模板复制到服务器 `/etc/enterprise-knowledge-workbench/backend.env` 和 `frontend.env`，替换每个明显占位值。真实环境文件不得提交 Git。

受控演示使用 `backend.demo.env.example` 与 `frontend.demo.env.example`，并必须实施网络 allowlist。正式生产使用 production 模板；其中 `baidu-sso` 只表示安全的 fail-closed 选择，不表示 SSO 已可用。

后端关键配置包括 PostgreSQL URL、CORS、认证 provider、3000 端口、`api/v1` prefix、上传根目录和 50 MiB 单文件上限。环境文件必须是 shell-compatible `KEY=value`，值含 shell 特殊字符时由部署管理员正确引用；不要在命令历史或日志打印真实密码。

Office 配置包括 converter 绝对路径、cache 根、超时、源/输出上限、全局并发数和 converter schema version。Ubuntu 验收基线使用官方 `/usr/bin/soffice`、30 秒超时、50 MiB 源上限、100 MiB 输出上限和并发 2；公司管理员应按服务器容量审核，不得把用户文件发送到公网 viewer。

发布前以环境文件运行：

```bash
set -a
source /etc/enterprise-knowledge-workbench/backend.env
set +a
cd /opt/enterprise-knowledge-workbench/releases/<release-id>/backend
pnpm config:check
```

## 6. 构建、发布与 migration

先执行只读预检：

```bash
bash deploy/scripts/preflight.sh
```

`release.sh` 需要一个已审核的源码目录、唯一 release ID，以及明确的数据库备份确认。它安装锁定依赖、运行前后端测试和构建、生成 Prisma client、执行 Stage 50 配置校验、执行 `prisma migrate deploy`、切换 current、重启服务并检查 readiness、Nginx和首页。脚本不会 seed，不会删除旧 release、上传、数据库或环境文件。

```bash
DB_BACKUP_CONFIRMED=yes bash deploy/scripts/release.sh /path/to/prepared-source <release-id>
```

在迁移前必须验证 PostgreSQL 备份可以恢复。正式发布只允许：

```bash
cd /opt/enterprise-knowledge-workbench/releases/<release-id>/backend
pnpm prisma migrate deploy
```

禁止在部署中使用 `migrate dev`、`db push` 或 `migrate reset`。seed 不得自动运行；受控演示首次初始化如确需演示数据，由部署人员审核后显式执行一次 `pnpm db:seed`。正式环境不得把 seed 作为惯例发布步骤。

PostgreSQL 可以与应用同机，也可以是公司独立服务。两种情况下均使用只授予目标 schema 所需权限的应用账号，并通过主机防火墙或数据库访问控制限制来源；同机数据库优先只监听 loopback，独立服务只允许应用服务器访问。

## 7. systemd 安装与管理

由运维审核并安装 `deploy/systemd/enterprise-knowledge-workbench-backend.service`。unit 使用专用用户、真实 `dist/src/main.js`、journald、优雅 SIGTERM、失败重启、`NoNewPrivileges`、`PrivateTmp`、只读系统和唯一上传目录写权限。它明确设置 `PATH=/usr/local/bin:/usr/bin:/bin`，通过 `/usr/bin/env node` 兼容安装在 `/usr/local/bin` 或 `/usr/bin` 的受控 Node。启动前直接执行已构建的 `dist/src/config/config-check.js`，systemd启动链路不调用 pnpm、ts-node或依赖安装，因此不会触发包管理器向只读 release写临时文件；它也不会自动 migration 或 seed。

```bash
sudo install -m 0644 deploy/systemd/enterprise-knowledge-workbench-backend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now enterprise-knowledge-workbench-backend.service
systemctl status enterprise-knowledge-workbench-backend.service
journalctl -u enterprise-knowledge-workbench-backend.service
```

上述 sudo 命令只供真实服务器运维执行，本阶段未执行。UTM Ubuntu 的真实 Node路径为 `/usr/local/bin/node`，已被 unit 的受控 PATH 覆盖；systemd 不依赖交互 shell PATH。pnpm只在服务启动之前的受控发布阶段使用，不再出现在 systemd启动链路。若其他目标服务器把 Node安装在这三个目录之外，应先更新并审核 unit 的 `Environment=PATH`，不得创建 `/usr/bin/node` 软链接或复制二进制文件掩盖配置差异。

## 8. Nginx 安装与配置

审核 `deploy/nginx/enterprise-knowledge-workbench.conf` 后替换主机占位符并安装。配置提供 SPA fallback、hash 资源长期缓存、`index.html` no-cache、55 MiB body 上限、上传/下载超时、API no-store、请求 IP/协议和 request ID 转发。上传目录不会被 Nginx alias 或目录浏览暴露。

受控演示必须把注释中的 `allow/deny` 替换为公司批准的实际 allowlist。正式 HTTPS 证书、私钥、TLS 策略和 80 到 443 跳转由公司运维提供；模板没有伪造证书路径。上线前：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## 9. 健康检查与验收

发布完成后同时检查：

```bash
systemctl is-active enterprise-knowledge-workbench-backend.service
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3000/health/ready
nginx -t
curl -fsS http://127.0.0.1/
curl -fsS http://127.0.0.1/api/v1/system/ping
```

`/health` 表示进程存活；`/health/ready` 表示数据库等关键依赖可用。健康响应不得添加连接串、密码、内部路径或堆栈。业务请求可能按认证策略返回 401/403，这与进程健康不同。

## 10. 更新与回滚

每次更新创建新 release，不覆盖旧目录。健康检查失败时停止后续发布操作并调查。代码回滚命令：

```bash
bash deploy/scripts/rollback.sh <previous-release-id>
```

回滚只把 current 指向已构建的旧 release 并重启；不会尝试破坏性回滚 migration。若新 migration 与旧代码不兼容，仅回滚代码可能无效，必须停止并使用数据库负责人审核过的备份恢复或前向修复方案。不要自动删除失败 release；审核后由管理员对具体路径单独处理。

## 11. 备份与恢复

数据库和 `/var/lib/enterprise-knowledge-workbench/uploads` 是两套独立持久状态，必须按一致时间点分别备份并联合恢复。数据库备份使用公司 PostgreSQL 标准工具和加密存储策略；上传备份必须保持权限、完整性和与 FileVersion 元数据的对应关系。任何恢复先在隔离环境演练。release 与环境配置也应纳入配置备份，但不得把秘密提交仓库。

## 12. 常见错误排查

- `config:check` 失败：按变量名修复缺失、占位或非法配置，不回显 DATABASE_URL。
- 服务启动但 readiness 503：检查 PostgreSQL 网络、账号权限、migration 和数据库状态。
- 上传失败：核对运行用户对 uploads 的写权限、磁盘空间，以及 Nginx 55 MiB 与后端 50 MiB 限制。
- 页面 404：确认 Nginx root 指向 `current/dist` 并保留 SPA `try_files`。
- API 404：确认 API prefix 为 `api/v1`，且 `proxy_pass http://127.0.0.1:3000` 没有错误的尾部路径改写。
- production 全部 401：当前 `baidu-sso` adapter 按设计 fail-closed；禁止临时改成 development 绕过。
- systemd 找不到 Node：先用 `systemctl show` 和 journald 核对 unit 的受控 PATH；只有在运行时安装目录确实不同且通过审核时才调整 `Environment=PATH`。systemd不应调用 pnpm；若日志出现 pnpm或ts-node，说明服务器仍在使用旧 unit。
- ExecStartPre 出现 `EROFS`：确认 unit 直接执行 `dist/src/config/config-check.js`，并确认 release已包含该构建产物。不要关闭 `ProtectSystem=strict`，也不要把 release加入 `ReadWritePaths`。
- Office preview 422/超时：确认原文件仍可下载，再核对 LibreOffice 官方包、服务身份、cache 空间/权限、转换超时与 journal 中的安全错误码。不要回显内部路径，不要删除源文件，不要改用公网 viewer。
- cache 无命中：确认 converter schema、FileVersion/checksum/mtime 和 cache inventory；新版本或源 mtime 变化应产生新 key，不能通过复用旧 PDF 掩盖身份变化。

## 13. 安全边界

真实密码只存在权限受控的 `/etc` 环境文件或公司秘密系统；Vite变量全部视为公开信息。Nginx是唯一内网入口，NestJS仅监听/暴露于本机网络边界。运行用户无 sudo，系统目录只读，仅上传目录可写。发布前执行锁文件安装、测试、配置校验、migration备份确认和健康检查。Docker路线保持备选，不与原生部署产物混用。

正式上线的明确阻塞项仍是：取得真实百度 SSO 契约并实现、测试可信的 adapter；完成公司证书、域名、网络和数据库审批；在真实 Linux 服务器完成本指南的人工验收。

## 14. Stage 54 前端与 Nginx 部署

当前 UTM Ubuntu受控 demo 使用源码目录 `/home/ziyuanhuang/workbench-source`、current release `/opt/enterprise-knowledge-workbench/current` 和构建时配置 `/etc/enterprise-knowledge-workbench/frontend.env`。前端环境文件只允许包含公开的 `VITE_*` 值：

```dotenv
VITE_API_BASE_URL=/api/v1
VITE_APP_ENV=production
VITE_DATA_SOURCE=api
VITE_FILE_UPLOAD_MODE=api
VITE_AUTH_PROVIDER=development
VITE_ENABLE_MOCK_API=false
```

这是静态生产构建的受控 demo配置，不包含数据库密码、后端环境变量、Token或其他秘密，也不把 `127.0.0.1:3000` 写入浏览器 bundle。正式生产仍必须等待百度 SSO，不能沿用 development provider。

在 Ubuntu项目根目录安装锁定依赖、读取构建环境并生成静态 `dist`：

```bash
cd /home/ziyuanhuang/workbench-source
pnpm install --frozen-lockfile
set -a
source /etc/enterprise-knowledge-workbench/frontend.env
set +a
pnpm test
pnpm run build
test -f dist/index.html
```

将静态产物复制到当前真实 release。命令只写明确的 `dist` 目标，不删除 release、backend、uploads或数据库：

```bash
sudo install -d -o root -g knowledge-workbench -m 0755 \
  /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist
sudo cp -a dist/. /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist/
sudo chown -R root:knowledge-workbench \
  /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist
sudo find /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist \
  -type d -exec chmod 0755 {} +
sudo find /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist \
  -type f -exec chmod 0644 {} +
test -f /opt/enterprise-knowledge-workbench/current/dist/index.html
```

安装项目站点配置并精确禁用 Ubuntu默认站点。没有使用宽范围删除：

```bash
cd /home/ziyuanhuang/workbench-source
sudo install -m 0644 deploy/nginx/enterprise-knowledge-workbench.conf \
  /etc/nginx/sites-available/enterprise-knowledge-workbench.conf
if [ -e /etc/nginx/sites-enabled/default ] || [ -L /etc/nginx/sites-enabled/default ]; then
  sudo unlink /etc/nginx/sites-enabled/default
fi
sudo ln -sfn /etc/nginx/sites-available/enterprise-knowledge-workbench.conf \
  /etc/nginx/sites-enabled/enterprise-knowledge-workbench.conf
sudo nginx -t
sudo systemctl reload nginx
```

配置监听80、使用 `server_name _`，root为 `/opt/enterprise-knowledge-workbench/current/dist`。`/api/v1/` 通过不带URI尾部的 `proxy_pass http://127.0.0.1:3000` 保留完整 API prefix；浏览器只访问同源 `/api/v1`。SPA使用 `try_files $uri $uri/ /index.html`，因此非文件路径刷新回到 index。`index.html` no-store，hash资源长期缓存，API no-store，上传上限55 MiB、超时300秒。没有 alias或autoindex暴露 uploads，也没有虚假 HTTPS配置。

在 Ubuntu本机验证 Nginx、前端和后端健康：

```bash
curl -fsS http://127.0.0.1/ >/dev/null
curl -fsS http://127.0.0.1/health
curl -fsS http://127.0.0.1/health/ready
curl -i http://127.0.0.1/api/v1/auth/me
```

最后在 Mac浏览器打开 `http://192.168.64.3`，确认显示企业知识工作台而非 Nginx欢迎页。打开浏览器网络面板，确认 API请求使用 `http://192.168.64.3/api/v1/...`，没有请求 Mac或Ubuntu的 `127.0.0.1:3000`。访问一个前端页面状态后刷新，确认 SPA不返回 Nginx 404。

失败时按顺序检查：

```bash
systemctl status nginx
journalctl -u nginx --no-pager -n 100
tail -n 100 /var/log/nginx/error.log
systemctl status enterprise-knowledge-workbench-backend.service
journalctl -u enterprise-knowledge-workbench-backend.service --no-pager -n 100
```

本阶段不包含 HTTPS、正式域名或百度 SSO。只有 Ubuntu Nginx部署和 Mac浏览器人工验收完成后，Stage 54才能最终验收通过。

## 15. Stage 55：重启与持久化验收

本节只验证现有部署，不清理、重置或自动创建业务数据。`deploy/scripts/verify-native-deployment.sh` 是只读检查：它不使用sudo、不重启服务、不读取环境文件、不执行数据库写入，也不上传、下载、修改或删除文件。

### A. 重启前基线检查

```bash
sudo systemctl is-enabled enterprise-knowledge-workbench-backend.service
sudo systemctl is-active enterprise-knowledge-workbench-backend.service
sudo systemctl is-active nginx
sudo systemctl is-active postgresql
sudo readlink -f /opt/enterprise-knowledge-workbench/current
test -f /opt/enterprise-knowledge-workbench/current/dist/index.html
test -f /opt/enterprise-knowledge-workbench/current/backend/dist/src/main.js
test -f /opt/enterprise-knowledge-workbench/current/backend/dist/src/config/config-check.js
test -d /var/lib/enterprise-knowledge-workbench/uploads

cd /home/ziyuanhuang/workbench-source
bash deploy/scripts/verify-native-deployment.sh
```

记录current实际目标，应保持为明确release，例如 `/opt/enterprise-knowledge-workbench/releases/20260724-initial`。不要修改软链接。脚本默认检查本机Nginx、后端、三个系统服务、release产物、uploads安全位置、首页、Nginx与后端健康接口，以及携带 `x-dev-user: dev-system-admin` 的 `/api/v1/auth/me`。

如需从其他受控地址检查，可只覆盖公开参数：

```bash
APP_URL=http://192.168.64.3 \
BACKEND_URL=http://127.0.0.1:3000 \
DEV_USERNAME=dev-system-admin \
bash deploy/scripts/verify-native-deployment.sh
```

### B. PostgreSQL与上传文件基线

在浏览器中选择一个现有演示知识包，记录其稳定ID、名称和文件数量；不要点击“重置演示数据”，不要删除知识包。上传一个专用于验收的小文件，记录页面显示的文件名、大小、FileAsset/FileVersion标识，并立即下载一次。对原文件和下载文件计算SHA-256，确认内容一致。

在Ubuntu只读记录uploads基线，不输出环境文件或数据库URL：

```bash
sudo find /var/lib/enterprise-knowledge-workbench/uploads -type f | wc -l
sudo du -sb /var/lib/enterprise-knowledge-workbench/uploads
```

数据库持久化以应用读取结果验收：记录上述知识包和文件关系，在每次重启后重新打开相同对象。不要为了验收直接写数据库，也不要再次seed。

### C. 逐服务重启验收

每次只重启一个服务，等待active后运行完整只读脚本：

```bash
sudo systemctl restart enterprise-knowledge-workbench-backend.service
sudo systemctl is-active enterprise-knowledge-workbench-backend.service
bash /home/ziyuanhuang/workbench-source/deploy/scripts/verify-native-deployment.sh

sudo systemctl restart nginx
sudo systemctl is-active nginx
bash /home/ziyuanhuang/workbench-source/deploy/scripts/verify-native-deployment.sh

sudo systemctl restart postgresql
sudo systemctl is-active postgresql
bash /home/ziyuanhuang/workbench-source/deploy/scripts/verify-native-deployment.sh
```

PostgreSQL重启期间ready可能短暂失败；等待服务active后重试，不要执行migration、reset或seed。每轮后在Mac浏览器打开 `http://192.168.64.3`，确认同一知识包和上传文件仍存在，并重新下载验收文件核对SHA-256。

### D. Ubuntu整机重启验收

先再次记录current目标和uploads文件数/大小，然后由用户在控制台执行：

```bash
sudo reboot
```

SSH恢复后执行：

```bash
sudo systemctl is-enabled enterprise-knowledge-workbench-backend.service
sudo systemctl is-active enterprise-knowledge-workbench-backend.service
sudo systemctl is-active nginx
sudo systemctl is-active postgresql
sudo readlink -f /opt/enterprise-knowledge-workbench/current
cd /home/ziyuanhuang/workbench-source
bash deploy/scripts/verify-native-deployment.sh
sudo find /var/lib/enterprise-knowledge-workbench/uploads -type f | wc -l
sudo du -sb /var/lib/enterprise-knowledge-workbench/uploads
```

重启前后current目标、uploads文件数/大小应一致。Mac浏览器应继续打开工作台；相同知识包、FileAsset/FileVersion关系应存在；验收文件应能再次下载且SHA-256一致。这分别验证release软链接、PostgreSQL数据和uploads内容在整机重启后保留。

### E. 故障检查与验收记录

失败时只读查看状态和日志：

```bash
systemctl status enterprise-knowledge-workbench-backend.service nginx postgresql
journalctl -u enterprise-knowledge-workbench-backend.service --no-pager -n 100
journalctl -u nginx --no-pager -n 100
journalctl -u postgresql --no-pager -n 100
tail -n 100 /var/log/nginx/error.log
```

记录每次脚本输出、服务状态、current目标、浏览器结果、知识包ID、文件标识和SHA-256。脚本成功只代表当次只读检查通过，不代表它自动完成了服务重启、整机重启或上传持久化人工验收。
