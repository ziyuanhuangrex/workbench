# 生产备份与安全恢复指南

## 1. 范围与边界

备份必须同时覆盖 PostgreSQL 数据库和 `/var/lib/enterprise-knowledge-workbench/uploads` 上传目录；必要的部署配置、Nginx/systemd/tmpfiles 模板、LibreOffice 包基线和发布版本信息应按公司配置管理流程保存。数据库元数据与上传文件共同构成文件业务状态，不能只备份其中一项。

`/var/cache/enterprise-knowledge-workbench/office-preview` 保存可重建的派生 PDF。常规业务恢复不依赖 cache 内容，但每次发布前备份必须记录 cache 路径、PDF 数量、逻辑字节、权限和非敏感 inventory SHA，便于判断重启、回滚或异常清理是否改变缓存。除非公司另有容量策略，不应把派生 cache 混入数据库/uploads 备份并误计为原始业务数据。

真实备份不得写入 Git 工作区，也不得把密码、`DATABASE_URL`、Token、私钥、完整环境文件或上传文件内容写入报告。备份文件应放在项目目录之外的受限目录，并由公司密码库或密钥系统管理加密密钥。

## 2. 账号、目录与配置

建议由 PostgreSQL 管理员创建最小权限的专用备份账号，只授予备份所需的连接和读取权限。不要把数据库超级管理员密码交给应用服务。将 `deploy/env/backup.production.env.example` 复制到公司批准的受限位置并填写占位字段；`PGPASSFILE` 必须是权限受限的文件，不得进入 Git。

建议：

- `BACKUP_ROOT` 使用 `/var/backups/enterprise-knowledge-workbench` 或公司等价的非 Git 路径，权限 `0700` 或按公司备份代理策略控制；
- 备份运行用户只读 `UPLOAD_ROOT`，只写 `BACKUP_ROOT`；
- `UPLOAD_ROOT` 必须与 release 和备份根目录分离；
- 备份环境文件只由 systemd 服务用户和授权运维角色读取；
- 备份加密密钥只保存在公司密码库、KMS 或密钥管理系统。

## 3. 备份频率、保留与 RPO/RTO

可从每日备份开始，再根据数据变化量调整频率和保留周期。RPO（恢复点目标）是公司最多愿意丢失多长时间的数据，例如每日备份意味着最坏情况接近一天；RTO（恢复时间目标）是从故障到恢复可用服务允许经过的最长时间。公司管理员应根据业务要求调整 `OnCalendar` 和 `BACKUP_RETENTION_DAYS`，并保留至少一份离线或异地副本。

## 4. 日常备份流程

1. 确认 PostgreSQL、上传目录和备份目标可访问；不要打印环境文件。
2. 通过受限环境文件设置 `BACKUP_ROOT`、`UPLOAD_ROOT`、`PGHOST`、`PGPORT`、`PGDATABASE`、`PGUSER` 和 `PGPASSFILE`。
3. 执行：

   ```bash
   set -a
   . /etc/enterprise-knowledge-workbench/backup.env
   set +a
   deploy/scripts/backup-native.sh
   ```

4. 脚本在独立时间戳目录生成 PostgreSQL custom-format dump、uploads tar 归档、SHA-256 文件和不含秘密的 manifest。
5. 运行校验：

   ```bash
   deploy/scripts/verify-native-backup.sh /var/backups/enterprise-knowledge-workbench/<时间戳目录>
   ```

6. 将备份目录复制到公司受控备份系统；不要把它复制进项目仓库或普通聊天记录。

重大发布备份还应保存 `current` 原始目标、目标 release inventory/关键 SHA、外部 env 的权限保持型副本、systemd unit/drop-in、Nginx 配置、tmpfiles 策略、包版本、数据库基线计数，以及 commit/tag/artifact SHA/release 映射。环境文件只保存于受限备份，不把正文或摘要以外的信息写入报告。

上传目录不存在属于配置错误；上传目录存在但为空时，备份脚本会停止而不会伪造成功的文件备份。

## 5. 完整性检查

每个备份目录必须有 manifest 和 SHA-256 校验文件。校验脚本会确认数据库 dump 非空、`pg_restore --list` 可以读取 custom format，并确认 uploads 归档可列出内容。SHA-256 只能证明文件在传输中未被改变，不能证明备份一定可以恢复；因此必须定期执行隔离恢复演练。

## 6. 隔离恢复演练

恢复只允许进入新建的临时数据库，数据库名必须以 `workbench_restore_verify_` 开头，并且不能与当前业务数据库同名。运行示例：

```bash
deploy/scripts/restore-native-verification.sh /var/backups/enterprise-knowledge-workbench/<时间戳目录>
```

脚本会读取当前数据库名、拒绝覆盖已有同名库，使用 `pg_restore` 恢复到临时库，检查 public 表和关键业务表，然后把 uploads 归档解压到 `mktemp` 临时目录，核对文件数量和总大小。默认成功后清理临时数据库和临时目录；需要调查失败现场时，管理员可显式设置 `KEEP_RESTORE_DB=yes` 或 `KEEP_RESTORE_DIR=yes`，并负责后续清理。脚本不会把业务表内容或上传文件内容打印出来。

## 7. 正式灾难恢复

1. 由值班负责人冻结写入并记录故障时间、RPO/RTO 和最近可用备份。
2. 在隔离环境先完成恢复演练，确认 dump、uploads 和 FileVersion 元数据相互匹配。
3. 由数据库管理员依据公司变更流程决定正式数据库恢复位置；本脚本不允许恢复到当前业务库。
4. 将 uploads 恢复到受限的正式目录，核对权限、文件数量和校验值，不覆盖未确认的现有目录。
5. 安全更新服务环境文件，启动后检查 `/health`、`/health/ready`、认证、知识包读取和文件下载。
6. 以空 Office cache 或隔离 cache 请求 DOCX/XLSX/PPTX 预览，证明派生 PDF 可由 uploads 原文件重建；随后检查原文件下载 SHA 和 LibreOffice 孤儿进程。
7. 记录恢复结果、未恢复数据和后续补偿措施。

## 8. 密码遗忘、泄露与失败处理

数据库应用密码遗忘时，由数据库管理员重置数据库用户密码，再更新受限 `backend.env` 或备份环境文件并安全重启服务。无需找回旧密码，禁止将新密码写入报告、Git commit 或普通聊天记录。若备份失败，保留非敏感错误信息，检查磁盘、权限、连接和备份账号；不要降低权限、使用超级管理员绕过或删除现有数据。怀疑备份泄露时立即撤销相关访问、轮换凭据并按公司安全事件流程处理。

## 9. systemd timer 模板

`deploy/systemd/workbench-backup.service.example` 和 `.timer.example` 只是模板。本阶段没有复制到 `/etc/systemd/system`，没有执行 `systemctl enable` 或 `start`。公司管理员应先根据 RPO/RTO、用户权限和 `BACKUP_ROOT` 调整模板，再执行：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now workbench-backup.timer
sudo systemctl status workbench-backup.timer
```

启用前必须由 Linux 管理员审阅 `EnvironmentFile`、`ReadWritePaths`、服务用户和备份目录权限。

## 10. 查看结果与季度演练

最近一次备份结果可通过备份目录中最新的 manifest 查看非敏感状态，并运行 `verify-native-backup.sh`。不要把 manifest 当成恢复证明。建议公司至少每季度执行一次真实隔离恢复演练，并在重大版本、数据库迁移、基础设施变更或安全事件后追加演练。备份文件存在不代表备份一定可恢复，只有成功的隔离恢复和健康检查才能提供可用证据。
