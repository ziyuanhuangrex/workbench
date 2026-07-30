# 企业内网生产交接指南

## 1. 目的与安全边界

本指南用于把工作台交由公司管理员正式部署和维护。公司上线时必须创建公司控制的新凭据，不沿用开发者个人密码、个人 GitHub 账号或个人 SSO 配置。生产密码、密钥和 Token 只能进入公司批准的密码库、密钥管理系统或服务器受限环境文件，不得进入源代码、Git、Stage 报告、部署文档或普通聊天记录。

当前 UTM Ubuntu 是“内网部署架构和业务闭环验收环境”，不等同于已经完成企业认证的正式生产环境。前后端、PostgreSQL、持久 uploads、Office 预览、备份、标准发布和代码回滚已经真实运行，但认证仍为 development provider。本指南不修改该虚拟机的真实密码、账号、数据库数据或 SSO 配置；在企业 SSO 完成前，不得向不受信任网络或真实生产用户开放。

## 2. 当前架构与状态边界

```text
Browser
  -> Nginx (静态 SPA、同源 /api/v1 代理)
  -> enterprise-knowledge-workbench-backend.service
     -> PostgreSQL (业务元数据、权限、访问日志)
     -> /var/lib/enterprise-knowledge-workbench/uploads (原文件)
     -> /usr/bin/soffice -> /var/cache/.../office-preview (派生 PDF)
```

持久状态与可替换代码严格分离：

- release：`/opt/enterprise-knowledge-workbench/releases/<release-id>`，`current` 原子指向一个明确 release；
- 运行配置：`/etc/enterprise-knowledge-workbench/backend.env` 和 `frontend.env`，不得进入 Git 或 artifact；
- 原文件：`/var/lib/enterprise-knowledge-workbench/uploads`，发布和回滚不得覆盖；
- Office cache：`/var/cache/enterprise-knowledge-workbench/office-preview`，是可重建派生数据，不得与 uploads 混淆；
- 备份：`/var/backups/enterprise-knowledge-workbench`，不得放入 release 或 Git；
- 数据库：由 PostgreSQL 独立管理，代码回滚绝不自动执行 migration down。

源码入口：前端在 `src/`，后端在 `backend/src/`，schema/migration 在 `backend/prisma/`，部署工具在 `deploy/`。本地开发从仓库 `README.md` 和 `docs/development/LOCAL_POSTGRES_AUTH_SETUP_GUIDE.md` 开始；Ubuntu 标准部署使用 `NATIVE_LINUX_DEPLOYMENT_GUIDE.md` 与 `NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md`。

## 3. 职责划分

| 角色 | 主要职责 |
| --- | --- |
| 公司 Linux 服务器管理员 | 服务器、SSH、系统用户、systemd、文件权限、补丁和主机备份 |
| PostgreSQL/数据库管理员 | 数据库实例、应用账号、备份恢复、权限、迁移窗口和容量 |
| 公司代码仓库管理员 | 公司内部仓库、分支保护、部署凭据、审计和成员权限 |
| SSO/身份系统管理员 | 公司认可的认证协议、应用注册、回调/受信 Header、密钥轮换和登出策略 |
| 工作台业务管理员 | 用户角色、权限、知识包业务数据和业务验收 |
| DNS、Nginx、TLS 证书管理员 | 内网域名、反向代理、证书部署、续期和网络访问策略 |

## 4. 公司应接管的资源

- Linux 服务器或虚拟机及其带外恢复方式；
- 公司内部代码仓库及发布分支；
- PostgreSQL 实例、数据库、备份目录和恢复凭据；
- Nginx、内网域名和 TLS 证书；
- `enterprise-knowledge-workbench-backend.service` systemd 服务；
- `/var/lib/enterprise-knowledge-workbench/uploads` 上传文件目录；
- `/var/cache/enterprise-knowledge-workbench/office-preview` 派生缓存及 LibreOffice 补丁责任；
- 发布目录、current 软链接、备份、监控和集中日志；
- 公司认可的 SSO 应用配置及其审计记录。

## 5. 凭据归属与治理

| 凭据类别 | 创建者 | 保存位置 | 允许访问 | 轮换方式 | 是否允许进入 Git |
| --- | --- | --- | --- | --- | --- |
| Linux SSH 管理账号/密钥 | 公司 Linux 管理员 | 公司密码库和受控 SSH 管理系统 | Linux 管理员、应急值班人员 | 按公司周期或人员变更轮换 | 否 |
| PostgreSQL 管理账号 | 公司数据库管理员 | 公司密码库/数据库密钥管理 | 数据库管理员 | 密码库轮换后同步验证 | 否 |
| 工作台数据库应用账号 | 公司数据库管理员 | 密码库；服务器 `/etc/enterprise-knowledge-workbench/backend.env` 仅保存运行所需值 | 后端服务用户、授权运维人员 | 先更新数据库用户，再更新环境文件并安全重启 | 否 |
| SSO Client ID/Secret 或对应身份配置 | 公司 SSO 管理员 | 公司密钥管理系统 | SSO 管理员和最小必要部署角色 | 按 SSO 策略轮换并验证 | 否；Client ID 是否公开须按公司策略判断，Secret 永不进入 Git |
| TLS 私钥 | DNS/Nginx/TLS 管理员 | 受限证书目录或证书管理系统 | TLS 管理员、Nginx 运行用户按最小权限读取 | 证书续期和密钥轮换 | 否 |
| Git 仓库访问凭据 | 公司代码仓库管理员 | 公司 Git 凭据管理系统或部署专用机器人 | 发布机器人和授权管理员 | 人员/Token 到期时撤销并重发 | 否 |
| 工作台业务管理员账号 | 工作台业务管理员与身份管理员 | 公司 SSO/密码库；不使用开发白名单 | 至少两名公司控制的管理员 | 按公司账号策略轮换或撤销 | 否 |

管理员不需要知道开发者原来的个人密码。正式上线前，公司应重新生成所有生产凭据；交接完成后，原个人生产凭据必须撤销或轮换。至少建立两个由公司控制的工作台管理员账号，避免单人失联。

`VITE_*` 变量会进入浏览器资源，只能放公开构建配置，不能存放密码、Token 或私钥。`backend.env` 可以存放后端运行凭据，但必须位于 `/etc/enterprise-knowledge-workbench/` 等受限目录并被 Git 忽略。正式环境不得继续使用 `AUTH_PROVIDER=development` 或 `x-dev-user`；上线前必须接入并验证公司认可的身份认证方式。当前 `baidu-sso` 仅是 fail-closed 的配置边界，不能视为已经接入真实百度 SSO。

## 6. 标准交接步骤

1. 公司准备服务器、网络、PostgreSQL、备份、监控和域名/TLS 基础设施。
2. 公司代码仓库管理员创建内部仓库，导入或镜像当前私有仓库，并配置成员、分支保护和发布审计。
3. 公司管理员分别创建 Linux、PostgreSQL、应用数据库、SSO、Git 发布和业务管理员凭据。
4. 按公司密钥管理流程填写服务器端 `backend.env` 和构建所需 `frontend.env`；确认前端文件没有秘密。
5. 按发布指南安装依赖、执行已批准的迁移和发布检查；不使用 reset、db push 或 seed 代替发布流程。
6. 公司管理员、数据库管理员、SSO 管理员和业务管理员执行联合验收：认证、权限、健康检查、上传下载、备份恢复和日志。
7. 执行一次备份恢复演练并记录恢复负责人、RTO/RPO 和结果。
8. 交接双方确认后，撤销开发者个人的生产 SSH、Git、数据库、SSO 和业务管理员权限。

## 7. 陌生管理员最小接管演练

管理员不读取任何 env 正文即可完成以下演练。命令中的 `<release-id>`、`<backup-path>` 和 `<approved-env-file>` 必须替换为审批系统中的明确值。

1. 确认服务和 release：检查 PostgreSQL、Nginx、backend 为 active，读取 `current` 真实目标，并请求 `/health`、`/health/ready` 和首页。systemd active 不能替代 readiness。
2. 查看非敏感日志：限定服务和时间窗口查看 journald；分享前脱敏用户、文件标识和请求路径，不复制 env、Authorization、Cookie 或完整错误日志到普通聊天。
3. 确认 migration：在当前 release 的 `backend` 中，以受控 env 运行 `pnpm exec prisma migrate status`；只允许 `migrate deploy`，禁止 reset、dev、db push 和 down。
4. 查看容量：统计 uploads 文件数/逻辑字节、Office cache PDF 数/容量和所在文件系统使用率；不要打印文件内容、storageKey 或业务文件名清单。
5. 创建备份：按 `BACKUP_AND_RECOVERY_GUIDE.md` 使用受限 `backup.env` 运行 trusted backup，再运行 verifier；备份目录存在不等于可恢复。
6. 部署：核对 clean commit、annotated tag、artifact manifest 和 SHA-256，远端再次验证，确认备份后运行标准 `release.sh`。不得逐文件覆盖 `current`。
7. 回滚：先确认旧 release 与当前 migration 兼容，再运行 trusted `rollback.sh '<release-id>'`；只回滚代码，不删除 release、不回滚数据库。
8. 更换 env：由凭据责任人先更新外部密码库/数据库，再原子安装受限 env，校验 owner/mode 和 config-check，最后受控重启并检查 health/readiness。禁止打印或提交 env。
9. Office 预览：确认 `/usr/bin/soffice` 来自受支持的 Ubuntu 官方包、服务用户可运行、cache 为服务用户 `0700`、无长期孤儿 soffice 进程；更新 LibreOffice 后必须重跑 DOCX/XLSX/PPTX 验收。
10. 准备 SSO：由身份管理员提供协议、issuer/metadata、client 标识、secret 保管位置、回调、claims、组/角色映射、登出和密钥轮换策略；在隔离环境实现并验证 adapter，关闭 development header 后才能进入正式生产门禁。

如果上述任一步依赖未记录的个人知识、个人账号或不可定位的秘密，交接不合格，应先补齐公司密码库条目、责任人和工单证据。

## 8. 日常健康检查与 Office 运维

- 每次检查同时覆盖 backend、PostgreSQL、Nginx、health、readiness、磁盘、最近备份、uploads 和 Office cache。
- Office cache 仅保存派生 PDF，可按审批的 tmpfiles 保留策略清理；不得删除 `.conversion-*` 活跃工作区，不得把清理 uploads 当作释放 cache 空间。
- LibreOffice 是复杂文件解析器，只从公司批准的 Ubuntu 仓库更新。补丁窗口前创建并验证备份，更新后检查版本/包来源、systemd sandbox、三类 Office 转换、历史版本、下载 SHA 和孤儿进程。
- cache 丢失应触发重新转换，不得导致原文件或数据库关系丢失；若原文件下载也失败，应按数据事件处理而不是重建业务数据。

## 9. 绝对禁止操作

- 在共享/生产数据库执行 `prisma migrate reset`、`migrate dev`、`db push`、migration down、自动 seed、删库或破坏性 SQL；
- 删除或覆盖 current、历史 release、uploads、备份、测试证据或数据库以“修复”发布；
- 手工逐文件覆盖已激活 release，或对失败 release 临时放宽为全局可写；
- 把真实密码、Token、Cookie、私钥、`DATABASE_URL`、PGPASSFILE 或 env 正文写入 Git、报告、命令行输出或普通聊天；
- 在未完成 SSO 时把 development provider 描述为正式生产认证；
- 用手工大幅跳时钟掩盖 NTP 问题；UTC 大偏差必须暂停发布并由主机管理员处理；
- 未验证备份就升级、重启、发布或回滚，或用删除业务数据解决磁盘压力。

## 10. 应急恢复

如果公司管理员遗忘数据库应用密码，应由数据库管理员重置数据库用户密码，并同步更新受限的 `backend.env`。不要求找回旧密码，也不得把新密码写入报告、Git commit、Stage 文档或普通聊天记录。更新后由 Linux 管理员执行安全的后端重启，再检查 `/health`、`/health/ready`、认证和基础读取；必要时按公司回滚流程恢复，不执行破坏性数据库命令。

## 11. 正式公司上线仍需提供

- 正式域名/IP、网络 allowlist、TLS 证书及续期责任；
- PostgreSQL 正式实例、最小权限应用/迁移/备份账号与密码库条目；
- 正式文件存储路径、容量、备份和恢复策略；
- 企业 GitLab/代码仓库、制品库、分支保护和发布审批；
- SSO/OIDC/SAML/LDAP 的真实协议参数、claim、用户/部门/角色映射和轮换策略；
- 至少两名正式业务管理员及权限验收；
- RPO/RTO、备份保留、异地副本、集中日志、监控和告警平台；
- LibreOffice 安全补丁、容量和转换失败响应责任人。

后续企业知识库集成应在上述上线门禁之后独立立项：先定义来源系统、数据分类、同步方向、身份与权限继承、冲突/删除语义、审计、容量和回滚，再实现 connector。Stage 63 不包含该集成。

## 12. 交接完成标准

交接完成必须同时满足：公司仓库和服务器由公司控制；至少两名公司管理员可维护系统；生产凭据由公司创建并可轮换；正式 SSO 已验证；备份和恢复演练成功；个人生产权限已撤销；所有未完成项记录在交接 checklist 中。

## 13. Stage 63 验收环境交接快照

截至 2026-07-30，当前 Ubuntu 内网验收环境的最终可追溯基线为：

- source commit：`09af86b823c448d445e6a08c8d1427343e93cd9e`；
- annotated tag：`stage63-handoff-final`；
- artifact SHA-256：`c0750706021374d0d954beef8a16eaa4b908b7f7fd87b089f93721a23c60c5b9`；
- release：`stage63-handoff-20260730T083727Z-final9-r1`；
- Stage 63 发布前备份：`/var/backups/enterprise-knowledge-workbench/stage63-pre-release/20260730T084715Z`；
- 数据库：20 个 public table、28 个成功 migration、9 个知识包、24 个文件资产、29 个文件版本、18 个知识包文件关系；
- uploads：20 个文件 / 295,877 字节；Office cache：8 个 PDF / 164,895 字节；
- Ubuntu 受控重启后 PostgreSQL、Nginx、backend 自动启动，`current` 与进程 cwd 仍为 final9-r1；
- final9-r1 -> final8-r1 -> final9-r1 轻量代码回滚闭环通过，没有执行 migration down；
- final7-r1、final8-r1、final9-r1、Stage 59I/62B/63 备份均保留；
- Git push 未执行，本地 `main` 相对 `origin/main` ahead；tag 不应在没有独立审批时推送。

该快照用于交接核对，不是正式生产资源清单。认证仍为 development provider；正式上线必须完成第 11 节列出的公司资源、SSO、TLS、凭据、监控、备份保留和责任人门禁。详细证据见 `docs/project/STAGE_63_FINAL_HANDOFF_TRACEABLE_RELEASE_AND_OPERATIONAL_CLOSURE_REPORT.md`。
