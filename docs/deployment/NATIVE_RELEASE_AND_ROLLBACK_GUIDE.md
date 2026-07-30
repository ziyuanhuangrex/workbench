# 原生 Linux 标准发布与回滚指南

本文用于公司管理员将已审核的 Mac 源码以一个完整、可校验的版本发布到 Ubuntu 原生部署环境。流程不使用 Docker，也不以人工逐个 SCP 文件作为长期发布方式。

## 1. 发布边界

- `releases/<release-id>`：可替换的应用代码、前后端构建产物、Prisma migration、部署脚本、服务模板和部署文档。
- `current`：只指向 `releases` 下某个明确版本的符号链接；发布和回滚通过原子替换该链接完成。
- `/etc/enterprise-knowledge-workbench/backend.env` 与 `frontend.env`：服务器受限配置，不进入发布包。
- `/var/lib/enterprise-knowledge-workbench/uploads`：持久上传数据，不随 release 创建、替换或删除。
- `/var/cache/enterprise-knowledge-workbench/office-preview`：LibreOffice 派生 PDF cache，可重建但必须在发布、重启和回滚前后记录 inventory；不进入 artifact 或 uploads backup。
- PostgreSQL：独立持久数据，不位于源码或 release 目录。
- `/var/backups/enterprise-knowledge-workbench`：独立备份空间，不进入发布包。

发布包不得包含个人密码、数据库连接串、Token、Secret、私钥、真实环境文件、上传文件、数据库备份、诊断结果或日志。公司管理员应使用公司生成和保管的凭据，不需要开发者旧密码。

## 2. 标准发布流程

### 2.1 源码与构建检查

1. 确认代码来源、目标 commit 和变更审批记录。
2. 查看工作区状态。构建脚本允许 dirty 工作区并会如实记录，但可追溯正式发布必须从已审核的 clean commit 构建；记录 annotated tag，且不得把构建产物、env、uploads、cache 或备份纳入 commit。
3. 确认 Node.js、pnpm 版本符合项目要求。
4. 选择一个不存在的、被 Git 忽略的绝对输出目录，例如项目内 `.release-artifacts/<release-id>`，或工作区外的受控目录。

Vite 配置会固化到浏览器资源。先准备一份经过审核、只含 `VITE_*` 公开构建变量的外部文件；不得使用后端环境文件。构建脚本会拒绝非 `VITE_*` 赋值及明显 shell 执行语法，并且不会把该文件放入发布包。随后脚本真实执行前端 `pnpm run build` 和后端 `pnpm build`，再按 `deploy/RELEASE_REQUIRED_FILES.txt` 组装内容：

```bash
FRONTEND_ENV_FILE=/absolute/path/to/reviewed-frontend.env \
deploy/scripts/build-native-release-artifact.sh \
  "$PWD/.release-artifacts/<release-id>" \
  '<release-id>'
```

输出包括一个 `.tar.gz` 发布包、一个 `.manifest` 和一个 `.sha256`。manifest 只含非敏感构建摘要，包括构建时间、release ID、commit、工作区状态、工具版本、迁移数量、包大小、发布包哈希和前端构建配置文件的 SHA-256，不记录配置文件路径或正文。

### 2.2 本地与 Ubuntu 双重验证

在 Mac 本地验证：

```bash
deploy/scripts/verify-native-release-artifact.sh \
  /absolute/path/to/<artifact>.tar.gz \
  /absolute/path/to/<artifact>.sha256 \
  /absolute/path/to/<artifact>.manifest
```

只有输出 `RELEASE_ARTIFACT_VERIFICATION=PASS` 的三件套才可传输。将三件套完整传到 Ubuntu 的受限 staging 目录，保持文件名不变，并在 Ubuntu 再运行同一验证命令。不得只复制新增脚本或直接覆盖 `current` 中的文件；这种做法无法证明源码、构建产物、migration 和运维脚本属于同一版本，Stage 57/58 已证明它会造成版本漂移。

验证器不能把归档内部文件当作外部可信策略。向 Ubuntu 传输验证工具时，必须按 `deploy/RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt` 保持目录结构同步可信 bootstrap 根，至少包含 required-files 清单、backend pnpm policy、验证器、release、rollback、权限归一化脚本和激活等待脚本。缺少任何文件时验证器会明确失败；不得只复制验证器本身。

### 2.3 备份确认与发布

发布负责人必须先确认最近数据库及 uploads 备份可读取且校验通过，并保留审批记录。确认后再执行：

```bash
sudo DB_BACKUP_CONFIRMED=yes \
  deploy/scripts/release.sh \
  /staging/<artifact>.tar.gz \
  /staging/<artifact>.sha256 \
  /staging/<artifact>.manifest \
  '<release-id>'
```

脚本先验证发布包、release ID，并核对服务器 `frontend.env` 的 SHA-256 与构建 manifest 一致，再解压到 `releases/.staging-*`。这项校验确认服务器留存的公开 Vite 配置就是生成静态资源时使用的配置，但不会输出其正文。脚本随后安装后端生产所需依赖、生成 Prisma client、执行已构建配置自检，并使用 `prisma migrate deploy` 应用已审核 migration。完整性检查通过后，staging 才会成为正式 release，随后原子切换 `current`。

切换后脚本先重启后端，再由 `wait-for-native-service-activation.sh` 在总超时内轮询 systemd active、`/health` 和 `/health/ready`。systemctl 返回成功只代表服务进程已启动，不代表应用端口已经 ready；NestJS 启动期间的 connection refused、暂时非 2xx、inactive 和单次超时均属于可重试状态。只有 health、readiness 和 service 同时成功后才继续检查 Nginx 与首页。首次 curl 失败不能立即判定发布失败；超时后才恢复原 `current`，并对 previous 再执行同样的健康等待。失败 release 保留用于排查，不会自动删除，也不会回滚数据库。

默认激活等待参数为 `ACTIVATION_TIMEOUT_SECONDS=60`、`ACTIVATION_POLL_INTERVAL_SECONDS=2`、`CURL_CONNECT_TIMEOUT_SECONDS=2`、`CURL_MAX_TIME_SECONDS=5`。所有值必须是正整数，且脚本限制在受支持的安全上限内；正式环境应结合实际启动时间调整，不建议设置过短。release 和 rollback 共享同一等待脚本，避免两套重试语义漂移。

### 2.4 macOS 归档与 Ubuntu 权限归一化

macOS 生成的 tar 可能携带开发机 UID/GID、`0700`/`0600` mode 和 Apple PAX 扩展属性；这些元数据不能作为 Ubuntu 运行权限。`COPYFILE_DISABLE=1` 只是构建策略声明，不能单独证明归档干净。构建脚本只在临时 staging 中递归清理 xattr，动态启用当前 tar 支持的 metadata 禁用参数，并在生成后结构化扫描 gzip 解压后的原始 tar 数据中的 PAX header。验证器会再次独立拒绝 `LIBARCHIVE.xattr`、`SCHILY.xattr`、`com.apple.provenance` 和 `com.apple.macl`。结构化扫描避免把归档内文档正文中的同名安全规则误判为元数据。最终 owner/group 和 mode 仍由 `release.sh` 在完整 staging 中明确归一化。

依赖安装和 Prisma 检查完成后、切换 `current` 前，发布脚本将 staging 归属设为 `root:knowledge-workbench`：release 根为 `0751`，后端及其他非公开目录/普通文件为 `0750`/`0640`，原有真实执行文件保留执行意图，`deploy/scripts/*.sh` 为 `0750`，前端 `dist` 目录/文件为 `0755`/`0644`。这样 `knowledge-workbench` 可运行后端，而不属于该组的 Nginx `www-data` 仍可沿 release 根进入并读取静态资源。

脚本随后使用 `runuser` 分别以 `knowledge-workbench` 和 `www-data` 验证目录穿越及关键文件读取。任一归一化或身份检查失败都会在 symlink 切换和 systemd 重启前退出并清理 staging，旧 `current` 保持不变。本地只能验证 mode 逻辑；真实身份访问必须在 Ubuntu 验收。

不得对失败 release 手工 `chmod` 后宣称标准发布成功。final5、final6-r1 和 final6-r2 的失败证据均应保留；final6-r1 含 PAX/xattr 元数据，final6-r2 曾因激活等待过早失败，均不得继续发布。修复后的后续候选必须使用新的 release ID，例如 final6-r3。

## 3. 发布前检查清单

- [ ] release ID 只含字母、数字、点、下划线和连字符，且不含 `..`。
- [ ] 目标 commit、变更范围和 migration 已审核。
- [ ] annotated tag、commit 和 `git status` 已记录；正式 artifact 来源工作树为 clean。
- [ ] 前后端真实构建成功。
- [ ] 本地发布包验证输出 PASS。
- [ ] manifest 中的前端配置 SHA-256 与目标服务器 `frontend.env` 一致。
- [ ] Ubuntu 接收的三件套再次验证为 PASS。
- [ ] Ubuntu 验收目录已按 bootstrap 清单同步激活等待脚本及其他可信文件。
- [ ] 正式 `backend.env`、`frontend.env` 位于 release 外且权限受限。
- [ ] 最近数据库和 uploads 备份已校验，并获得发布负责人确认。
- [ ] 目标 release ID 尚不存在。
- [ ] `current` 当前指向 `releases` 下的有效版本。
- [ ] 已约定发布窗口、观察人和失败处置负责人。

## 4. 发布后检查清单

- [ ] `current` 指向预期 release。
- [ ] 后端 systemd 服务为 active，并在等待窗口内通过 `/health` 与 `/health/ready`。
- [ ] `/health` 与 `/health/ready` 成功。
- [ ] Nginx 配置检查成功，前端首页可访问。
- [ ] 认证和一项只读业务查询通过。
- [ ] 上传目录和既有文件未被修改。
- [ ] Office cache inventory 已记录；DOCX/XLSX/PPTX 和历史版本预览、原文件下载通过。
- [ ] 记录 release ID、manifest SHA-256、审批人、执行人和结果，不记录秘密。
- [ ] 观察 journald 与 Nginx 错误日志，不复制敏感原文到普通报告。

下一次标准 Ubuntu 发布必须使用本流程，使 Stage 57/58 经人工 SCP 安装的脚本重新纳入同一受控 release，消除 Mac 源码与 Ubuntu current 的漂移。

## 5. 回滚条件与流程

出现新版本无法启动、健康或就绪检查失败、关键只读流程异常，且问题可由旧代码版本规避时，可考虑代码回滚。执行前必须确认旧 release 仍完整、目标 migration 与当前数据库兼容，并获得公司发布负责人批准。

```bash
sudo deploy/scripts/rollback.sh '<existing-release-id>'
```

回滚脚本只接受 `releases` 根目录内的明确 release ID，验证必需文件后原子切换 `current`，并使用同一总超时等待 systemd、health 和 readiness。验证失败时会恢复回滚前链接，并重新验证原版本；恢复失败会输出 `PREVIOUS_RELEASE_RECOVERY=FAILED` 并返回非零。脚本不删除任何 release，也不恢复数据库。

应用代码回滚不等于数据库回滚。`prisma migrate deploy` 产生的数据库变化不会随 symlink 反转；禁止使用 Prisma reset 处理生产回滚。不兼容 migration 必须提前采用向后兼容设计，或由数据库管理员制定并审核独立恢复方案。

带 Office preview 的 release 回滚还要验证：旧代码是否支持当前数据库、原 Office 文件下载是否保持、旧版不支持 Office preview 时是否返回明确的预期状态、uploads/cache inventory 是否未改变。重新激活新 release 后应证明 cache 可复用、三类 Office preview 恢复且没有孤儿 LibreOffice 进程。

## 6. 主机重启门禁

当系统提示 restart required 时，只能在新 release 首轮验收和新备份验证完成后安排受控重启。重启前后记录 current、backend PID/cwd、PostgreSQL/Nginx/backend 状态、核心数据库计数、uploads 文件数/字节/inventory SHA、Office cache inventory 和选定原文件 SHA。重启后必须证明三个服务自启动、四个 HTTP 入口正常、current/cwd 正确、业务计数及原文件未变、Office preview 仍可用且没有孤儿进程。

时钟审计应分别记录部署端和服务器的 timezone、UTC 与 NTP 状态。时区显示不同不等于 UTC 偏差；如果 UTC 有大幅跳变风险，暂停发布并由主机管理员修复，不得在数据库运行中手工粗暴改时钟。

## 7. 失败证据与保管

发布失败时保留失败 release、三件套、manifest、SHA-256、执行时间、非敏感错误摘要、健康检查结果和审批记录。不得在报告或聊天中记录密码、完整连接串、Token、Cookie、Authorization header 或私钥。

发布包按公司软件制品管理策略存入访问受控的制品库，限制发布负责人读取，并设置保留期限。超过期限后由公司管理员按审批流程销毁发布包及 staging 副本；不得删除仍是 `current`、回滚候选或事故调查证据的版本。

## 8. 职责与审批

- 代码仓库管理员确认来源 commit 和权限。
- 发布负责人生成并验证发布包，记录 manifest 和 SHA-256。
- Linux 管理员负责 Ubuntu staging、release 执行和 systemd/Nginx 检查。
- 数据库管理员审核 migration、确认备份，并判断数据库兼容性。
- 业务管理员完成发布后只读验收。
- 回滚须由发布负责人和数据库管理员共同确认；涉及数据库恢复时另走独立审批。

真实公司环境应将传输、制品保管、发布审批和操作审计纳入公司平台。本指南建立基础流程，不替代公司的变更管理与灾难恢复制度。
