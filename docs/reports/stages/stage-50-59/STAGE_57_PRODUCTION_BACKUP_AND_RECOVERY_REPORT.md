# Stage 57：生产备份与安全恢复演练基础报告

## 1. Stage 57 目标

为公司管理员提供 PostgreSQL 数据库、上传文件归档、SHA-256 校验、manifest 和隔离恢复演练基础。脚本只接受显式安全目录和 PostgreSQL 连接参数；恢复只能创建 `workbench_restore_verify_` 前缀的临时数据库和 `mktemp` 临时目录，不触碰当前业务数据库或正式 uploads。

## 2. 实际检查的文件

本阶段只检查了直接相关范围：

- `backend/.env.example`
- `deploy/env/*.example`
- `deploy/scripts/`
- `deploy/systemd/`
- `docs/deployment/`
- `.gitignore`

重点确认了 `FILE_STORAGE_LOCAL_ROOT` 的生产示例路径、PostgreSQL 配置来源、现有 systemd 运行用户和 uploads 持久化目录约定。没有读取或打印真实 `backend.env`、`DATABASE_URL`、密码或 Token。

## 3. 新增或修改的文件

新增：

- `deploy/scripts/backup-native.sh`
- `deploy/scripts/verify-native-backup.sh`
- `deploy/scripts/restore-native-verification.sh`
- `deploy/env/backup.production.env.example`
- `deploy/systemd/workbench-backup.service.example`
- `deploy/systemd/workbench-backup.timer.example`
- `docs/deployment/BACKUP_AND_RECOVERY_GUIDE.md`
- `docs/reports/stages/stage-50-59/STAGE_57_PRODUCTION_BACKUP_AND_RECOVERY_REPORT.md`

修改：

- `.gitignore`：增加 `.local-backups/`、`.restore-verification/`、真实备份环境文件和 `.pgpass` 的项目专用忽略规则；
- `docs/REPORT_INDEX.md`：加入 Stage 57 报告和备份恢复指南。

未修改业务代码、Prisma schema、migration、真实环境文件、数据库用户、Linux 用户、SSH key 或现有 systemd 服务。

## 4. 备份范围与设计

`backup-native.sh` 使用 `set -euo pipefail` 和 `umask 077`，要求调用者显式提供 `BACKUP_ROOT`、`UPLOAD_ROOT`、`PGHOST`、`PGPORT`、`PGDATABASE`、`PGUSER`、`PGPASSFILE`。它拒绝 Git 工作区、过宽目录、临时根目录以及与 uploads 互相包含的备份根目录；uploads 不存在或为空时停止，不伪造文件备份成功。

数据库使用 PostgreSQL 官方 `pg_dump --format=custom`，密码只通过受限 `PGPASSFILE` 传递。上传目录使用 tar gzip 归档。每次备份建立独立 UTC 时间戳目录，生成数据库 dump、uploads 归档、SHA-256 校验文件和不含业务内容/秘密的 manifest。manifest 记录时间、主机标识、版本标签、文件名、大小、文件数量、SHA-256、pg_dump 版本和成功结果。

`verify-native-backup.sh` 要求 manifest 和校验文件存在，核对文件非空、SHA-256、`pg_restore --list` 和 tar 内容列表；它不会解压到正式 uploads。

## 5. 恢复安全保护

`restore-native-verification.sh` 必须先使用当前 `PGDATABASE` 查询并确认当前业务数据库名称；无法确认时停止。临时数据库名固定以 `workbench_restore_verify_` 开头，并拒绝同名已存在数据库。恢复使用 `pg_restore --no-owner --exit-on-error`，只检查 public 表、关键项目表和 Prisma migration 表，不输出业务行数据。

上传归档只解压到本次 `mktemp` 创建的临时目录，拒绝绝对路径和 `..` 路径，并核对恢复后的文件数量和大小。退出清理前再次验证临时数据库安全前缀且不等于当前库；`KEEP_RESTORE_DB=yes` 和 `KEEP_RESTORE_DIR=yes` 才会保留失败现场，默认成功后清理。脚本从未配置或执行 `dropdb` 针对业务数据库。

## 6. systemd 定时任务边界

新增的 service/timer 只是 example 模板，使用专用受限环境文件、`knowledge-workbench` 用户、`ProtectSystem=strict`、`ReadWritePaths` 备份目录、`PrivateTmp`、`NoNewPrivileges` 和 `UMask=0077`。本阶段没有复制到 `/etc/systemd/system`，没有执行 `systemctl daemon-reload`、`enable` 或 `start`；公司管理员应根据 RPO/RTO 审阅后人工启用。

## 7. 实际执行的命令及真实结果

| 命令/检查 | 真实结果 |
| --- | --- |
| `bash -n deploy/scripts/backup-native.sh` | 通过 |
| `bash -n deploy/scripts/verify-native-backup.sh` | 通过 |
| `bash -n deploy/scripts/restore-native-verification.sh` | 通过 |
| 既有 `preflight.sh`、`release.sh`、`rollback.sh`、`verify-native-deployment.sh` 语法检查 | 通过 |
| `pg_dump --version` | 通过，PostgreSQL 17.10 客户端可用 |
| `pg_restore --version` | 通过，PostgreSQL 17.10 客户端可用 |
| `psql --version` | 通过，PostgreSQL 17.10 客户端可用 |
| `createdb --version` / `dropdb --version` | 通过，PostgreSQL 17.10 客户端可用 |
| `git check-ignore` 四个备份路径 | 通过，均命中项目专用规则 |
| 已跟踪备份/密码文件检查 | 无匹配 |
| 部署范围高风险内容扫描 | 仅命中 example 中的 `replace_with...` DATABASE_URL 占位值；未发现真实秘密 |
| 新增脚本安全失败检查 | 通过：未指定 `BACKUP_ROOT`、缺少备份目录时均返回非零并给出明确错误 |
| `pg_isready -h 127.0.0.1 -p 5432` | 失败/阻塞：本机 PostgreSQL 无响应 |

## 8. 真实备份与恢复状态

### 8.1 PostgreSQL 数据库备份

**未执行，未成功。** 当前 Codex 环境没有可用的项目 PostgreSQL 连接，且不能读取或打印 UTM Ubuntu 的真实 `backend.env`。没有伪造 dump，也没有使用超级管理员或猜测密码绕过。

### 8.2 上传文件备份

**未执行，未成功。** 当前环境无法安全确认 Ubuntu 的真实 uploads 根目录和内容；没有把本地假目录当作生产上传目录，也没有创建伪造归档。

### 8.3 SHA-256 验证

**未执行。** 因没有真实备份产物，未运行 `verify-native-backup.sh`，未宣称校验通过。脚本逻辑已通过语法和安全失败检查。

### 8.4 数据库隔离恢复

**未执行。** 没有创建临时数据库，因此没有临时数据库名称、pg_restore 恢复或数据库清理动作。脚本内置了 `workbench_restore_verify_` 前缀、业务库不相等和已有同名拒绝检查。

### 8.5 上传文件临时恢复

**未执行。** 没有创建或清理临时恢复目录。脚本只允许恢复到本次 `mktemp` 目录，并默认在成功/失败退出时清理。

## 9. 临时资源清理状态

本轮未创建临时数据库、临时恢复目录或真实备份目录，因此不存在需要清理的临时资源。未来在 Ubuntu 执行时必须记录实际临时数据库名称、是否清理和临时目录是否清理。

## 10. 是否发现真实秘密

未发现真实密码、完整 `DATABASE_URL`、Token、Secret、私钥或上传业务内容。扫描命中的 PostgreSQL URL 均为已有 example 占位值。报告和脚本没有记录真实连接参数。

## 11. 未执行事项与已知风险

- 未连接当前 Ubuntu PostgreSQL；
- 未读取真实 uploads 目录；
- 未执行真实 pg_dump、tar 归档、SHA-256、pg_restore 或上传文件恢复；
- 未安装或启用 systemd timer；
- timer 的 `ExecStart` 假设备份脚本随 current release 可用，正式部署时需确认脚本发布路径或改为公司受控绝对路径；
- 公司仍需配置专用备份账号、受限 PGPASSFILE、备份存储、加密密钥、保留策略和监控告警。

## 12. 公司管理员仍需完成的事项

1. 在 Ubuntu 受控 shell 中填写公司备份环境文件，不把它放入 Git。
2. 运行真实 `backup-native.sh`，确认数据库 dump、uploads 归档、manifest 和 SHA-256 均生成于项目目录之外。
3. 运行 `verify-native-backup.sh` 并保存非敏感结果。
4. 在隔离 PostgreSQL 实例或临时数据库执行 `restore-native-verification.sh`，确认关键表、文件数量和总大小后清理临时资源。
5. 将备份复制到加密、访问受控且不与生产主机同处的备份系统。
6. 按 RPO/RTO 审阅 systemd timer 模板，人工安装、验证并记录最近一次备份结果。
7. 至少每季度执行一次真实恢复演练，并记录恢复负责人、RTO/RPO 和异常。

## 13. 结论

**PASS WITH LIMITATIONS**

备份、校验、隔离恢复脚本、配置模板、systemd 示例、Git 忽略规则和中文指南已完成，静态安全检查和脚本语法检查通过；但当前环境无法连接实际 Ubuntu PostgreSQL 或确认生产 uploads，因此数据库备份、上传备份、SHA-256、数据库隔离恢复和上传临时恢复均未真实通过，必须由公司管理员在 Ubuntu 上补验。
