# Stage 62B：Office 文档预览 Ubuntu 生产加固、标准发布与完整验收报告

## 1. 最终结论

**PASS**

Stage 62A 的 `docx`、`xlsx`、`pptx` Office -> PDF 预览能力已通过 Ubuntu 24.04 ARM64 正式 LibreOffice、低权限服务身份、持久派生缓存、systemd sandbox/resource limits、标准 Linux artifact、完整备份、真实 API/PostgreSQL/浏览器验收，以及 final8-r1 -> final7-r1 -> final8-r1 受控回滚闭环。

最终状态：

- `current`：`/opt/enterprise-knowledge-workbench/releases/stage62-office-preview-20260730T040319Z-final8-r1`。
- backend process cwd：final8-r1 的 `backend`。
- direct health、readiness、Nginx health、frontend：均为 HTTP 200。
- Nginx configuration：PASS。
- public table：20；成功 migration：28，无待执行 migration。
- KnowledgePackage：8；FileAsset：20；FileVersion：24；PackageFile：15。
- uploads：15 个文件 / 156,150 字节。
- Office preview cache：6 个 PDF；重新激活后路径、大小和 mtime 清单未变化。
- final7-r1、Stage 62B 新备份、Stage 59I 历史备份均保留。
- `/var/tmp` 中 Stage 62B 传输和辅助文件已清理。
- 没有执行 migration down、reset、db push、seed、数据库重建或破坏性 SQL。
- 没有 Git commit/push。

## 2. 范围与基线

Ubuntu：

- 地址：`192.168.64.3`。
- OS：Ubuntu 24.04.4 LTS。
- 架构：ARM64 / aarch64。
- 应用根：`/opt/enterprise-knowledge-workbench`。
- 初始 current：`/opt/enterprise-knowledge-workbench/releases/stage59-local-20260729-final7-r1`。
- 初始 uploads：8 个文件 / 12,605 字节。
- 初始数据库核心计数：20 tables / 28 migrations / 7 packages / 14 assets / 17 versions / 12 relations / 9 access logs。

只读预检确认 final7-r1 与进程 cwd 一致，服务使用 `knowledge-workbench:knowledge-workbench`，health/readiness/frontend/Nginx/PostgreSQL 正常，新 candidate 不存在，Stage 59I backup 和历史 release 保留。Stage 62A 没有 Prisma schema 变化，因此本阶段 migration 必须保持 28。

## 3. 本地实现与自动化

Stage 62B 在 Stage 62A 基础上增加：

- 全局 Office 转换并发上限，默认 2、允许范围 1-8。
- 保留同一 FileVersion single-flight，避免相同请求重复启动 LibreOffice。
- backend HOME/XDG/Fontconfig/UserInstallation 使用受限 cache 边界。
- systemd 只允许 uploads 和 Office preview cache 写入。
- systemd-tmpfiles 30 天派生缓存清理，并排除 `.conversion-*` 活跃工作目录。
- service sandbox、资源和文件权限加固。

源码状态：

- manifest source commit：`2a53431a2c93`。
- working tree：dirty，artifact manifest 如实记录，没有伪造 clean 状态。

本地自动化全部通过：

- Office/backend 定向：5 suites / 53 tests。
- 前端完整：166/166。
- 前端 production build：PASS，118 modules transformed。
- 后端 unit：49 suites / 447 tests。
- 后端 E2E：24 suites / 94 tests。
- backend typecheck/build/lint：PASS。
- deploy shell syntax、artifact verifier、`git diff --check`：PASS。

## 4. Artifact 与标准发布

Release：

`stage62-office-preview-20260730T040319Z-final8-r1`

Artifact：

- 本地目录：`/private/tmp/stage62b-final8-r1.QAwFzQ/stage62-office-preview-20260730T040319Z-final8-r1`。
- 文件：`enterprise-knowledge-workbench-stage62-office-preview-20260730T040319Z-final8-r1.tar.gz`。
- SHA-256：`7cfc74de478edbc335f045edb4ab4232fa2d4280adc293f9494d899d54dddb17`。
- 大小：691,056 bytes。
- migration 数：28。
- artifact、manifest、bootstrap、secret scope、symlink/path boundary、extended metadata：本地和 Ubuntu 均 PASS。

Mac 与 Ubuntu 时钟约有 2 小时偏差，tar 在 Ubuntu 输出 future timestamp 警告。SHA、manifest、路径和 metadata 验证均通过，未篡改 artifact；该时钟偏差记录为运维风险。

trusted standard release 完成：

- production dependency install：PASS。
- Prisma client generate：PASS。
- `prisma migrate status`：28 migrations，no pending migrations。
- config-check：PASS。
- permission normalization：PASS。
- activation wait：attempt 1 pending，attempt 2 health/readiness pass。
- current 原子切换到 final8-r1。
- process cwd、systemd、Nginx、四个 HTTP 端点：PASS。
- final7-r1 和备份保留。

## 5. 发布前备份

Stage 62B 新备份：

`/var/backups/enterprise-knowledge-workbench/stage62b-pre-release/20260730T041014Z`

验证结果：

- trusted PostgreSQL custom-format dump 可读取。
- uploads archive 可读取：8 个文件 / 12,605 logical bytes。
- manifest 和 SHA-256 完整。
- final7-r1 文件 inventory 与关键 SHA 通过。
- backend/frontend env 权限保持型备份通过。
- systemd、Nginx、apt/LibreOffice baseline 已保存。
- 备份位于批准的 BACKUP_ROOT，不在 release 或 uploads 中。
- Stage 59I backup `/var/backups/enterprise-knowledge-workbench/stage59i-pre-release/20260729T083147Z` 保留。

首次 LibreOffice 安装 wrapper 错误地查找不存在的 Stage 62B trusted backup manifest 路径，因此在 apt 前安全停止；修正为调用实际 trusted verifier 后才安装软件。该失败没有安装包、切换 current、重启服务或写数据库。

## 6. LibreOffice 供应链

安装来源仅为 Ubuntu official `ports.ubuntu.com/ubuntu-ports`，没有第三方 PPA、随机二进制、curl installer 或公网 viewer。

- LibreOffice：`24.2.7.2 420(Build:2)`。
- package version：`4:24.2.7-0ubuntu0.24.04.6`。
- core architecture：`arm64`。
- `/usr/bin/soffice` realpath：`/usr/lib/libreoffice/program/soffice`。
- launcher package：`libreoffice-common`。
- binary package：`libreoffice-core`。
- Writer、Calc、Impress 与必要字体/依赖来自相同官方仓库。
- 新增 packages：90；removals：0；约 407 MB。
- `knowledge-workbench` 非 root 身份 headless startup：PASS。
- 不依赖 DISPLAY 或公网服务。
- 安装期间 backend PID 未变化。

安装后的系统提示已有 `System restart required` 和 2 个可更新包；本阶段未扩大范围执行 OS reboot 或全局升级，记录为后续运维事项。

## 7. 运行目录与生产配置

运行身份：`knowledge-workbench:knowledge-workbench`，非 root。

主要边界：

- cache：`/var/cache/enterprise-knowledge-workbench/office-preview`。
- cache owner/mode：`knowledge-workbench:knowledge-workbench:0700`。
- LibreOffice HOME/XDG/Fontconfig/UserInstallation 均位于受限 Office cache 边界。
- conversion workspace：cache 下随机 `.conversion-*`，完成后清理。
- uploads：`/var/lib/enterprise-knowledge-workbench/uploads`，权限没有扩大。
- cache 不在 release、uploads、Git artifact 或 database backup 中。

production backend env：

- 修改前 SHA：`974ebdfb39f8b46b407f43c0c28bd96e833467547fb0380baee0427d099dc173`。
- 修改后 SHA：`06745380d8bc0f8b777664fab98e1b6630760d06335bbe29ea12a3cd89b007d3`。
- owner/mode：`root:knowledge-workbench:0640`。

非敏感配置：

- converter：`/usr/bin/soffice`。
- cache root：`/var/cache/enterprise-knowledge-workbench/office-preview`。
- timeout：30,000 ms。
- max source：52,428,800 bytes。
- max output：104,857,600 bytes。
- max concurrent conversions：2。
- converter schema：`libreoffice-pdf-v1`。

报告不包含 backend.env 内容、DATABASE_URL、密码或 token。

## 8. systemd 与清理策略加固

已验证的 unit 策略：

- `NoNewPrivileges=yes`。
- `PrivateTmp=yes`。
- `PrivateDevices=yes`。
- `ProtectSystem=strict`。
- `ProtectHome=yes`。
- `ProtectKernelTunables=yes`。
- `ProtectKernelModules=yes`。
- `ProtectControlGroups=yes`。
- `RestrictSUIDSGID=yes`。
- `LockPersonality=yes`。
- `UMask=0077`。
- `MemoryHigh=1 GiB`。
- `MemoryMax=1.5 GiB`。
- `TasksMax=256`。
- `LimitNOFILE=65536`。
- `ReadWritePaths` 仅包含 uploads 与 Office preview cache。

`systemd-analyze security` 从 `8.3 EXPOSED` 改善到 `6.8 MEDIUM`。没有启用可能破坏 LibreOffice 的 `MemoryDenyWriteExecute` 或过窄 `SystemCallFilter`。

Ubuntu 24.04 的 `systemd-tmpfiles` 不支持本轮最初使用的 `--dry-run` 参数，首次配置脚本因此失败并完成权限保持型 rollback；未重启服务。修正后使用 unmatched no-op prefix 做 parse validation，再执行真实 create。隔离清理测试证明：

- 过期派生文件会被删除。
- `.conversion-*` 活跃 workspace 不会被删除。
- 真实 cache PDF 未改变。
- 30 天策略已安装。

## 9. 真实 Office API、PostgreSQL 与缓存验收

专用知识包：

- code：`stage62b_office_20260730073340`。
- name：`STAGE62B-OFFICE-UBUNTU-20260730073340`。
- active PackageFile：3。

真实结果：

| 类型 | 预览 | PDF bytes | PDF SHA-256 | 原文件 SHA-256 |
| --- | --- | ---: | --- | --- |
| DOCX current V2 | 200 / inline PDF | 25,279 | `2607c7fb79794a3015c4c2774b9782be2b82fc846e737ee95d06f331b8612ccd` | `aac751b91fd53d5957c4903261b12094a142e52eea826cb8278f4dfa1527e5e5` |
| DOCX historical V1 | 200 / inline PDF | validated | `6132dcca80c080e7c5ebac62c905f675174292f273167fd8ba35da511c44fd94` | `656f2415d71f9ce31ed8c3c9f365729f1e2468779e2717513e15f40831e0a78c` |
| XLSX | 200 / inline PDF | 11,302 | `080cbd6edd87a44cec4bba74b2f63a1fd524b66cc62989c67ce3d8a448a511ba` | `99d7e7b2ee4e661deb65191e284acdc1f5ddb3f18355dc06a55381abc3ed8d23` |
| PPTX | 200 / inline PDF | 19,412 | `0ea78659af52e570a7ce0c8e1311d1f46e10d1709734dfea0fd3543ec5cc5bea` | `76bda5a30983fb170110592c9fec8841f386fa9d6fa1a53db1a791c711c66d96` |

验收覆盖：

- 三种 Office 上传、完成和 PackageFile attach。
- 列表显示实际 FileVersion 文件名与预览/下载按钮。
- 下载保持原 Office MIME、attachment disposition 和源 SHA。
- DOCX replace 保持 FileAsset ID，新增 V2；V1 仍可预览和下载。
- 同名 CREATE_NEW 产生独立 FileAsset/FileVersion 和独立 cache key。
- PPTX 两个并发 preview 只产生一个转换结果。
- 重复预览 cache inventory/mtime 不变。
- linked asset delete 返回 409；reader delete 返回 403。
- 独立资产软删除后 preview/download 返回 404，版本历史保留。
- 损坏 OOXML 返回 422 `OFFICE_PREVIEW_CONVERSION_FAILED`，响应不泄露路径、storageKey、命令或 env；原始损坏文件仍可下载后再软删除。
- displayName、current filename、tag 搜索均返回专用知识包。
- FileAccessLog 关联准确的 FileAsset/FileVersion。

发布后只读审计：

- Stage 62B assets：6，其中 active linked 3、soft-deleted acceptance assets 3。
- Stage 62B versions：7。
- successful PREVIEW logs：34。
- successful DOWNLOAD logs：16。
- expected failed PREVIEW logs：1。
- unexpected HTTP 500：0。
- LibreOffice orphan process：0。

派生 PDF 没有创建 FileAsset/FileVersion/PackageFile；上述数据库实体只来自明确要求的真实 Office 业务验收源文件。

## 10. 真实浏览器验收

自动化浏览器确认：

- production 首页加载并完成开发身份认证。
- Stage 62B 包可见，包含 3 个文件。
- DOCX/XLSX/PPTX 均显示“预览”和“下载”。
- Console error count：0。
- 自动浏览器安全策略阻止 popup 时，前端显示“文件暂不可预览，请下载后查看”，降级路径清晰且下载入口保留。

自动控制环境不允许打开 PDF 新标签页，没有使用脚本注入、直接 URL 或其他绕过。用户随后在真实浏览器明确确认：

- DOCX current V2 PDF：PASS。
- DOCX historical V1 PDF：PASS。
- XLSX PDF：PASS。
- PPTX PDF：PASS。
- Office original downloads：PASS。
- visual layout：PASS。

因此 Stage 62A 的浏览器限制已在 Stage 62B 闭环，最终结论不是 `PASS WITH LIMITATIONS`。

## 11. 数据库与 uploads 变化

核心计数：

| 指标 | 发布前 | 最终 |
| --- | ---: | ---: |
| public tables | 20 | 20 |
| successful migrations | 28 | 28 |
| KnowledgePackage | 7 | 8 |
| FileAsset | 14 | 20 |
| FileVersion | 17 | 24 |
| PackageFile | 12 | 15 |
| uploads files | 8 | 15 |
| uploads bytes | 12,605 | 156,150 |

增量由专用 Stage 62B 测试包、三种关联 Office 资产、DOCX 替换版本、同名隔离资产和两个异常夹具资产组成。三个验收专用资产按语义软删除；uploads 原文件没有物理删除。回滚/重新激活只增加正常 PREVIEW/DOWNLOAD access logs，不修改核心业务计数。

## 12. 受控回滚与重新激活

### final8-r1 -> final7-r1

- trusted backup verifier：PASS。
- 原子切换和 activation wait：PASS。
- final7 process cwd、health/readiness/frontend/Nginx：PASS。
- 20 tables / 28 migrations；没有 migration down。
- Stage 62B 包、3 个关系和 DOCX 两个版本在 final7 可读取。
- final7 Office preview 返回预期 `415 UNSUPPORTED_PREVIEW_TYPE`。
- DOCX current V2 与 historical V1 原文件下载 SHA 均正确。
- uploads：15 / 156,150；cache：6；均未改变。
- final8-r1 保留。

final8 的 required-files policy 比 final7 多一项 `dir:deploy/tmpfiles`。第一次使用 final8 policy 验证 final7 时在 atomic switch 前安全失败，current 和服务未变化。随后门禁确认：

- final7/final8 `rollback.sh` 字节完全一致。
- 两份 required-files 清单仅相差已审计的 `dir:deploy/tmpfiles`。
- 使用 final7 自身同一 trusted rollback 逻辑验证其时代清单。

没有修改 final7、final8 或 required-files 清单来规避验证。

### final7-r1 -> final8-r1

- final8 trusted target policy：MODERN。
- activation wait：attempt 1 pending，attempt 2 pass。
- final current/process cwd：final8-r1。
- DOCX current、DOCX V1、XLSX、PPTX preview：均 200。
- 三种原 Office download：均 200 且 SHA 正确。
- cache paths、sizes、mtime 在服务重启和四次 preview 后完全不变，证明跨重启 cache reuse。
- LibreOffice orphan process：0。
- 数据库核心计数、uploads、cache 均保持。
- unexpected HTTP 500：0。
- automatic recovery：未触发。

## 13. 临时文件清理

清理前 `/var/tmp` 中仅有以下批准条目：

- `stage62b-create-and-verify-pre-release-backup.sh`
- `stage62b-final8-r1-transfer`
- `stage62b-install-and-verify-libreoffice.sh`
- `stage62b-read-only-preflight.sh`
- `stage62b-temp-cleanup.sh`

allowlist 安全门禁通过后删除 3 个独立脚本、完整 transfer directory 和 cleanup script 自身。清理后无 `stage62b-*` 条目。清理期间 current、backend PID、数据库、uploads、cache、release 和 backup 均未变化。

## 14. 失败、修正与真实性说明

| 事件 | 原因 | 影响与修正 |
| --- | --- | --- |
| 首次 scp 找不到本地 preflight | 命令误在 Ubuntu shell 执行 | 未上传、未执行；回到 Mac 后重试 |
| LibreOffice install gate 找不到 backup manifest | wrapper 假设了错误 manifest 路径 | apt 前停止；改用 trusted verifier |
| `systemd-tmpfiles --dry-run` 不支持 | Ubuntu 24.04 工具无该选项 | 配置 rollback；改为 no-op prefix parse validation + real create |
| 首次 standard release 报 `APP_ROOT: readonly variable` | wrapper 与 trusted script 变量冲突 | release 创建/切换前停止；重命名 wrapper 变量后成功 |
| 首次 API acceptance 创建包返回 404 | 使用了错误 API route | 修正为实际 versioned API route |
| PackageFile 返回 400 | payload 使用 `description` 而非 `note` | 修正契约并断点复用既有包/资产 |
| 同源 PDF SHA 断言失败 | LibreOffice PDF 可包含不同转换 metadata | 改为验证 PDF signature、独立 ID/cache 与各自可读性 |
| 损坏 DOCX 返回 200 | 原 fixture 是 ASCII，LibreOffice 按文本导入 | 改为结构有效但非 OOXML 的 ZIP，真实返回 422；旧测试资产软删除 |
| post-audit soffice owner 失败 | launcher 错误限定为 core package | 分别验证 common launcher 与 ARM64 core binary |
| post-audit DOCX V1 count 为 2 | 查询同时统计 linked V1 与 CREATE_NEW V1 | 将业务哈希查询限定到 active PackageFile；独立资产另行验证 |
| 首次 rollback required-files mismatch | final8 新增 tmpfiles requirement | atomic switch 前停止；审计唯一差异后使用字节相同的 target-era trusted policy |

所有失败均保留真实输出并在危险动作前停止或执行自动恢复，没有通过删除业务数据、放宽权限、修改 sudoers、跳过密码验证或伪造 PASS 解决。

## 15. 已知风险与后续事项

- production config-check 输出仍为 `nodeEnv=development`、`authProvider=development`。这是继承的部署身份语义，不属于 Stage 62B Office preview 范围；本阶段没有擅自修改认证。正式生产认证上线前必须单独治理。
- Mac/Ubuntu 时钟偏差导致 artifact future timestamp warning，应修复 NTP/host time sync。
- Ubuntu 报告 system restart required，且有 2 个可更新包，应在独立维护窗口处理并重新验证服务。
- LibreOffice 属于复杂文件解析器，应持续跟踪 Ubuntu security updates，保持来源固定并安排补丁窗口。
- cache 是单机派生缓存；多实例部署可选择每实例独立 cache 或设计经过审计的共享缓存。
- systemd security `6.8 MEDIUM` 仍有改进空间，但不应在缺少真实 Office 回归的情况下贸然加入 `MemoryDenyWriteExecute` 或过窄 syscall filter。

## 16. 最终证明

- 正式 Ubuntu LibreOffice：PASS。
- 非 root 低权限身份：PASS。
- cache/temp/Fontconfig/UserInstallation 边界：PASS。
- standard artifact 与远端 SHA：PASS。
- 独立 final8 release：PASS。
- final7 和历史备份保留：PASS。
- DOCX/XLSX/PPTX 当前预览：PASS。
- DOCX 历史预览：PASS。
- 原 Office 下载：PASS。
- cache、replace、同名隔离、软删除、权限、日志：PASS。
- 真实浏览器 PDF 展示：PASS（用户明确确认）。
- Console、HTTP 500 和健康门禁：PASS。
- final8 -> final7 -> final8：PASS。
- 最终 current：final8-r1。
- destructive migration/reset/db push/seed：未执行。
- Git commit/push：未执行。

**Stage 62B 最终结论：PASS。**
