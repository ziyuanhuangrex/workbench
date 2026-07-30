# 生产监控、日志治理与故障响应指南

## 1. 健康检查模型

`/health` 只表示后端进程可以响应，并返回服务、版本、环境和时间等非敏感摘要；它不查询数据库。`/health/ready` 会执行数据库健康检查，只有依赖基本就绪时返回成功。因此 systemd `active` 只说明进程状态，不代表业务一定可用；至少还要同时检查 readiness、Nginx 和持久目录。

三层关系：Nginx 是内网入口并代理健康端点；后端承载 API；PostgreSQL 是 readiness 的关键依赖。Nginx 正常但后端或数据库异常时，首页静态资源可能仍能打开，但 API 和 readiness 会失败。

Office preview 还依赖受支持的 LibreOffice、uploads 原文件和独立派生 cache。普通 health/readiness 成功不证明 DOCX/XLSX/PPTX 转换可用；发布、LibreOffice 更新、主机重启和 cache 策略变更后必须额外执行三类 Office 预览、历史版本和原文件下载检查。

## 2. 运行健康脚本

`deploy/scripts/check-runtime-health.sh` 检查后端、PostgreSQL、Nginx、health/readiness、uploads 所在磁盘、备份目录权限、最近 manifest、备份年龄和 SHA-256 文件。默认阈值为磁盘 80% WARNING、90% CRITICAL，备份超过 26 小时 WARNING；无 manifest、无校验文件、服务停止或端点失败为 CRITICAL。未配置的可选项显示 SKIPPED。

退出码：0 为 OK，1 为 WARNING，2 为 CRITICAL。脚本不重启服务、不运行备份/恢复、不读取数据库业务表或上传文件内容，也不使用 development 身份或 `x-dev-user`。公司监控平台未来可根据退出码和 journal 触发告警；本阶段没有接入短信、邮件、Slack 或其他外部系统。

## 3. systemd timer 模板

`workbench-healthcheck.service.example` 使用 `knowledge-workbench`、受限 monitoring 环境文件和 systemd 安全限制；timer example 每 5 分钟运行一次。它们只是模板，本阶段未复制到 `/etc/systemd/system`，未执行 daemon-reload、enable 或 start。管理员审核路径、权限和阈值后再人工安装。

下一次标准 release 必须包含 Stage 57 的备份/恢复脚本和 Stage 58 的健康/诊断脚本，不能继续依赖人工复制。

## 4. journald 与日志治理

后端 systemd unit 的标准输出和错误均写入 journald，没有必要再重复配置应用文件日志。查看最近日志：

```bash
journalctl -u enterprise-knowledge-workbench-backend.service --since '30 minutes ago' --no-pager
```

日志可能包含用户标识、请求路径、文件标识和错误堆栈。未经脱敏的 journal、Nginx access log 或 error log 不得直接发到普通聊天、群聊或工单。严禁记录密码、完整 `DATABASE_URL`、Token、Authorization header 或 Cookie。

Nginx access log 记录请求访问情况，error log 记录代理、连接和配置错误，两者用途不同。journald 保留时间、日志轮转和磁盘上限由公司 Linux 管理员统一确定。若日志无限增长，会直接影响服务可用性和故障恢复空间。

## 5. 磁盘与备份告警

- 80%：WARNING，检查日志、备份保留、uploads 增长和可释放空间，安排扩容或受控清理。
- 90%：CRITICAL，立即限制非必要写入并由管理员处置，禁止盲目删除数据库或上传文件。
- 最近备份超过阈值：先确认 timer/手工任务、磁盘、备份账号和 manifest；重新备份前确认没有正在运行的备份或恢复。
- Office cache 快速增长：先核对转换请求、30 天 tmpfiles 策略、`.conversion-*` 活跃目录和孤儿 soffice 进程。只清理经过批准的派生 cache；绝不删除 uploads 或数据库记录释放空间。

“目录中有备份文件”不代表可恢复。必须同时检查 manifest、SHA-256、`pg_restore --list`，并按季度执行隔离恢复。

## 6. 故障排查顺序

1. 记录发生时间、影响范围和发现方式。
2. 检查 Nginx、后端和 PostgreSQL systemd 状态。
3. 检查 `/health` 和 `/health/ready`，区分进程与依赖问题。
4. 检查 uploads/备份目录、磁盘和权限。
5. 查看限定时间范围的 journald 和 Nginx error log，并先脱敏。
6. 生成安全诊断摘要，不读取 env、数据库内容或上传内容。
7. 确认当前是否存在 migration、上传、备份或恢复，再决定是否重启服务。
8. 禁止把 reset、db push、删库或清空 uploads 当作排障步骤。
9. Office 故障按顺序检查 converter 包来源/版本、服务用户执行能力、cache owner/mode/空间、systemd sandbox、转换超时和孤儿进程；不要把用户文件复制到公网 viewer。

## 7. 常见故障处理

### 后端服务停止

检查 `systemctl status`、最近 journal、配置自检和 release 入口。确认没有迁移或恢复操作后，由授权管理员按变更流程重启；重启后验证 health、readiness 和基础读取。

### PostgreSQL 不可用

检查 PostgreSQL active、磁盘、连接数、数据库管理员告警和网络。不要打印连接串，不要提升应用账号或 reset 数据库。数据库恢复只能由数据库管理员在隔离环境验证后执行。

### Nginx 正常但工作台无法访问

确认静态 root/current、后端本机端口、反向代理、health/readiness 和浏览器网络路径。首页可开但 API 失败时优先检查后端和 readiness；502/504 优先检查 upstream 状态和 Nginx error log。

### 上传目录不可写

检查目录存在性、挂载、磁盘、inode、`knowledge-workbench` 权限和 systemd `ReadWritePaths`。不要改成全局可写，不要移动、覆盖或删除现有上传内容。

## 8. 安全诊断摘要

调用者必须显式指定 Git 工作区之外的新目录：

```bash
deploy/scripts/collect-safe-diagnostics.sh /var/tmp/workbench-diagnostics-<事故编号>
```

脚本生成 `diagnostics-summary.txt`、`diagnostics-manifest.txt` 和 `diagnostics.sha256`，目录权限 700、文件权限 600。摘要仅包含系统、资源、服务状态、HTTP 状态码、工具版本、release、uploads 数量/总大小和备份摘要；不包含原始 env、数据库内容、上传文件名/内容、原始 journal、Nginx 日志、Cookie、Authorization header、密钥或凭据，也不会自动上传或发送。

原始日志默认不收集，因为即使没有密码，也可能包含用户和文件身份信息。管理员分享诊断摘要前仍须人工审阅。

## 9. 严重级别建议

- P1：工作台完全不可用、数据库/上传数据风险、安全事件或恢复失败。
- P2：主要功能异常、readiness 持续失败、备份连续失败或容量接近临界。
- P3：局部异常、单项任务失败、性能下降或容量预警。

## 10. 事故记录与职责

事故记录至少包含发生/发现/恢复时间、影响范围、发现方式、临时处置、根因、恢复时间和后续措施。公司正式环境必须明确监控负责人、日志负责人、告警接收人、数据库负责人和备份恢复负责人，并使用 `INCIDENT_RECORD_TEMPLATE.md` 完成复盘。

本阶段只建立监控和响应基础，没有修改 journald、logrotate、Nginx 或系统全局配置，也没有接入真实公司告警系统。
