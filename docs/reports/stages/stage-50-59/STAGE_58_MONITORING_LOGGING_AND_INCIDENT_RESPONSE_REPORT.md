# Stage 58：生产运行监控、日志治理与故障响应基础报告

## 1. Stage 58 目标

为原生 Linux 部署建立运行健康检查、安全诊断摘要、systemd 定时检查 example、日志治理和故障响应基础，使公司管理员能够发现服务停止、数据库依赖异常、磁盘不足、备份过期或校验文件缺失，并在不收集秘密和业务内容的前提下形成诊断证据。

## 2. 实际执行环境

- 操作系统：Ubuntu 24.04 LTS，aarch64
- 后端服务：`enterprise-knowledge-workbench-backend.service`
- 后端运行账号：`knowledge-workbench`
- PostgreSQL 服务：`postgresql`
- Nginx 服务：`nginx`
- 上传目录：`/var/lib/enterprise-knowledge-workbench/uploads`
- 备份根目录：`/var/backups/enterprise-knowledge-workbench/stage57b`

报告不记录密码、完整 `DATABASE_URL`、Token、Secret 或 PGPASSFILE 内容。

## 3. 实际检查的文件

- `deploy/scripts/check-runtime-health.sh`
- `deploy/scripts/collect-safe-diagnostics.sh`
- `deploy/scripts/release.sh`
- `deploy/env/monitoring.production.env.example`
- `deploy/systemd/workbench-healthcheck.service.example`
- `deploy/systemd/workbench-healthcheck.timer.example`
- `deploy/nginx/enterprise-knowledge-workbench.conf`
- `docs/deployment/MONITORING_AND_INCIDENT_RESPONSE_GUIDE.md`
- `docs/deployment/INCIDENT_RECORD_TEMPLATE.md`
- `.gitignore`
- Ubuntu 当前 backend、PostgreSQL、Nginx、uploads 和备份目录状态

## 4. 新增或修改的文件

本轮验收结果更新仅修改：

- `docs/reports/stages/stage-50-59/STAGE_58_MONITORING_LOGGING_AND_INCIDENT_RESPONSE_REPORT.md`
- `docs/REPORT_INDEX.md`

没有修改业务代码、数据库、systemd、Nginx 或系统全局配置，没有执行 Git commit 或 push。

## 5. 健康检查范围

`check-runtime-health.sh` 检查后端、PostgreSQL、Nginx systemd active 状态，`/health`、`/health/ready`，uploads 可访问性及磁盘使用率，备份根目录权限，最近 manifest、备份年龄和 SHA-256 文件。curl 使用连接和总超时；脚本不读取数据库业务表、上传文件名/内容或真实环境文件，不执行备份、恢复或服务重启，也不使用 development/x-dev-user。

## 6. OK/WARNING/CRITICAL 规则

- 退出码 0 / OK：已配置检查全部正常；
- 退出码 1 / WARNING：磁盘达到 warning、备份过期或备份目录权限需要复核；
- 退出码 2 / CRITICAL：服务停止、端点失败、持久目录不可访问、无 manifest、SHA-256 缺失或磁盘达到 critical；
- 未配置可选项显示 SKIPPED，不伪装成 OK。

默认磁盘 WARNING 为 80%，CRITICAL 为 90%；最近备份最大允许时长为 26 小时。

## 7. Ubuntu 脚本同步情况

Ubuntu 当前 release 最初不包含 Stage 58 新增脚本，首次执行出现：

```text
No such file or directory
healthcheck_exit_code=127
```

用户随后从 Mac 源码目录通过 SCP 上传：

- `check-runtime-health.sh`：5,127 字节
- `collect-safe-diagnostics.sh`：6,394 字节

安装位置：

```text
/opt/enterprise-knowledge-workbench/current/deploy/scripts/
```

安装权限和所有权：mode 750、owner `root`、group `knowledge-workbench`。两个脚本的 `bash -n` 和可执行权限检查均通过。

这再次证明 Ubuntu 当前 release 曾落后于 Mac 源码版本。下一次正式 release 必须包含 Stage 57 和 Stage 58 脚本，不应长期依赖人工 SCP。本次没有执行完整 release、切换 current、rollback、Git commit 或 Git push。

## 8. Ubuntu 真实健康检查结果

真实执行 `deploy/scripts/check-runtime-health.sh`：

- backend service is active：OK
- PostgreSQL service is active：OK
- Nginx service is active：OK
- health endpoint returned success：OK
- readiness endpoint returned success：OK
- upload root exists and is accessible：OK
- upload disk usage is 31%：OK
- backup root permissions are restricted：OK
- latest backup directory and manifest exist：OK
- latest backup is 2 hours old：OK
- latest backup SHA-256 file exists：OK
- `SUMMARY: OK`
- `healthcheck_exit_code=0`

该结果来自真实 Ubuntu，不是 macOS mock 测试。systemd active、应用存活、数据库 readiness、持久目录、磁盘和最近备份状态均通过。

## 9. 安全诊断摘要设计

`collect-safe-diagnostics.sh` 只收集 UTC 时间、主机和系统摘要、uptime、内存/磁盘摘要、服务 active/enabled、health/readiness HTTP 状态码、工具版本、current release、可用 Git SHA、uploads 文件数量/总大小，以及最近备份时间/大小/manifest/SHA 状态。

明确排除 backend.env、真实 `.env`、`DATABASE_URL`、PGPASSFILE、SSH/TLS 私钥、数据库内容、dump 内容、上传文件名/内容、Cookie、Authorization header、用户数据、原始 journal 和 Nginx 日志。诊断包不会自动压缩、上传或发送到外部系统。

## 10. Ubuntu 真实诊断生成结果

真实执行 `deploy/scripts/collect-safe-diagnostics.sh`，输出目录：

```text
/var/tmp/workbench_diagnostics_stage58_20260727T072900Z
```

- `diagnostics_exit_code=0`
- 输出：`Safe diagnostics collected`
- 目录权限：700
- 所有者：`knowledge-workbench:knowledge-workbench`
- `diagnostics-summary.txt`：1,795 字节，权限 600
- `diagnostics-manifest.txt`：377 字节，权限 600
- `diagnostics.sha256`：181 字节，权限 600
- `diagnostics-summary.txt` SHA-256：OK
- `diagnostics-manifest.txt` SHA-256：OK
- 没有自动上传、压缩或发送到外部系统

## 11. 敏感模式检查结果

源码范围高风险扫描通过，仅识别到既有 example 占位值，没有发现真实秘密。

用户在清理阶段对实际诊断文件执行附加敏感模式 grep 时，目标文件已经清理，命令返回：

```text
No such file or directory
```

因此，**实际生成诊断文件的附加模式扫描未完成**，不得写成 clean 或 PASS。诊断脚本设计明确不读取 backend.env、`DATABASE_URL`、PGPASSFILE、数据库内容、上传文件名/内容、Cookie、Authorization header 或原始日志；截图和本报告未观察到真实秘密。该项作为非阻塞限制保留。

## 12. 清理和验收后状态

- `diagnostics_cleanup=ok`
- `transfer_directory_cleanup=ok`
- `/var/tmp/stage58-scripts` 已清理
- 诊断临时目录已清理
- 后端服务：active
- `health_after_cleanup=ok`
- `readiness_after_cleanup=ok`

安装到 current release 的两个正式脚本保留，不属于临时文件。清理没有修改业务数据库、uploads、服务配置或系统配置。

## 13. systemd timer 状态

- healthcheck service/timer 仍只是 example；
- 未安装到 `/etc/systemd/system`；
- 未执行 `systemctl daemon-reload`；
- 未 enable；
- 未 start；
- 未接入公司外部告警平台。

这符合 Stage 58 禁止自动启用 timer 的要求，不属于验收失败。公司监控平台未来可根据退出码和 journal 触发告警。

## 14. 日志治理原则

后端继续使用 journald，不重复配置应用文件日志。日志可能包含用户标识、请求路径、文件标识和错误堆栈，分享前必须脱敏；严禁记录或传播密码、完整连接串、Token、Authorization header 或 Cookie。Nginx access/error log 用途不同，保留、轮转和磁盘上限由公司 Linux 管理员确定。

## 15. 故障响应流程

指南要求先记录时间和影响，再检查 Nginx、后端、PostgreSQL、health/readiness、磁盘和持久目录，随后查看限定时间范围且脱敏的日志并生成安全诊断摘要。重启前确认没有 migration、上传、备份或恢复任务。禁止以 reset、db push、删库或清空 uploads 处理故障。

事故模板覆盖编号、P1/P2/P3、时间、影响、发现方式、状态、临时处置、根因、数据影响、备份恢复、命令、日志位置、责任人、改进、复盘和关闭确认。

## 16. 发布内容一致性

`release.sh` 已增加显式发布前清单，要求 Stage 57 三个备份/恢复脚本、Stage 58 两个监控/诊断脚本、`deploy/systemd/*.example`、`deploy/env/*.example` 和 `docs/deployment/` 存在。当前 Ubuntu 的人工 SCP 只用于完成本次验收；下一次正式发布必须通过标准 release 流程消除版本差异。

## 17. 实际执行命令及结果摘要

| 命令或操作 | 真实结果 |
| --- | --- |
| Ubuntu 脚本首次执行 | 文件不存在，退出码 127 |
| SCP 上传并安装两个脚本 | 成功，mode 750，root:knowledge-workbench |
| 两个脚本 `bash -n` 和可执行检查 | 通过 |
| `check-runtime-health.sh` | 退出码 0，全部检查 OK |
| `collect-safe-diagnostics.sh` | 退出码 0，三份文件真实生成 |
| 诊断目录/文件权限检查 | 目录 700，文件 600，通过 |
| `diagnostics.sha256` | summary 和 manifest 均 OK |
| 实际诊断文件附加敏感模式 grep | 未完成；文件已清理，返回 No such file or directory |
| 诊断目录和传输目录清理 | 通过 |
| 清理后 backend、health、readiness | 全部正常 |

## 18. Git 和秘密检查

`.local-diagnostics/` 和真实 `monitoring.production.env` 已由项目专用规则忽略。源码范围扫描未发现真实私钥、密码、PGPASSWORD、Client Secret、API Key、Access Token、Authorization 或 Cookie 值。本报告没有输出数据库密码、完整 `DATABASE_URL`、Token、Secret 或 PGPASSFILE 内容。

## 19. 未执行或未修改事项

- 未执行数据库操作或服务重启；
- 未修改业务代码、数据库、systemd、journald、logrotate、Nginx 或系统全局配置；
- 未安装或启用 healthcheck timer；
- 未接入外部告警平台；
- 未执行完整 release、rollback、Git commit 或 Git push；
- 未开始 Stage 59。

## 20. 已知限制

1. 实际诊断文件的附加敏感模式 grep 因文件已清理而未完成，不能宣称该项 clean。
2. 当前 Ubuntu release 曾缺少 Stage 58 脚本。
3. systemd timer 尚未启用。
4. 尚未接入公司告警平台。
5. journald/Nginx 保留和轮转策略仍需公司管理员确定。
6. 下一次标准 release 必须消除人工 SCP 带来的版本差异。

## 21. 公司管理员仍需完成的事项

1. 通过下一次标准 release 发布 Stage 57 和 Stage 58 文件。
2. 审核 monitoring 环境文件和 healthcheck service/timer 后人工安装启用。
3. 配置公司监控平台接收退出码和 journal 告警。
4. 确定 journald、Nginx 日志保留、轮转和磁盘上限。
5. 下一次诊断演练在清理前完成实际文件的附加敏感模式扫描。
6. 明确监控、日志、告警、数据库和备份恢复责任人。

## 22. 最终结论

**PASS**

Ubuntu 真实健康检查全部为 OK，后端、PostgreSQL 和 Nginx 均 active，health/readiness 成功，uploads、磁盘、最近备份、manifest 和 SHA-256 状态正常。安全诊断摘要真实生成，目录/文件权限和 SHA-256 校验通过，临时诊断与传输目录安全清理，清理后业务服务仍正常。附加敏感模式 grep 未完成已作为非阻塞限制如实记录；本阶段没有修改业务代码、数据库、systemd 或系统配置。
