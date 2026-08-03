# Stage 57B：Ubuntu 真实备份与恢复验收报告

## 1. Stage 57B 目标

在真实 Ubuntu 部署环境中完成 PostgreSQL 数据库和上传文件备份、SHA-256 与结构校验、隔离数据库恢复、上传文件临时恢复和安全清理，并确认全过程不修改当前业务数据库、正式上传目录或应用账号权限。

## 2. 实际执行环境

- 操作系统：Ubuntu 24.04 LTS，aarch64
- PostgreSQL 客户端版本：16.14
- 后端服务：`enterprise-knowledge-workbench-backend.service`
- 服务状态：后端、Nginx、PostgreSQL 均为 `active`
- 后端运行账号：`knowledge-workbench`
- 业务数据库：`manufacturing_knowledge_workbench`
- 数据库应用账号：`knowledge_app`
- 上传目录：`/var/lib/enterprise-knowledge-workbench/uploads`

验收过程没有记录数据库密码、完整 `DATABASE_URL` 或 PGPASSFILE 内容。

## 3. 实际检查的文件

- `deploy/scripts/backup-native.sh`
- `deploy/scripts/verify-native-backup.sh`
- `deploy/scripts/restore-native-verification.sh`
- `deploy/env/backup.production.env.example`
- `deploy/systemd/workbench-backup.service.example`
- `deploy/systemd/workbench-backup.timer.example`
- `docs/deployment/BACKUP_AND_RECOVERY_GUIDE.md`
- `docs/reports/stages/stage-50-59/STAGE_57_PRODUCTION_BACKUP_AND_RECOVERY_REPORT.md`
- `.gitignore`
- Ubuntu 当前 backend systemd 服务、PostgreSQL 连接配置来源和实际上传目录

## 4. 新增或修改的文件

本轮仅更新文档：

- `docs/reports/stages/stage-50-59/STAGE_57B_UBUNTU_BACKUP_RESTORE_ACCEPTANCE_REPORT.md`
- `docs/REPORT_INDEX.md`

没有修改业务代码、备份脚本、数据库、角色、密码、Linux 账号或 SSH key，没有执行 Git commit 或 push。

## 5. Ubuntu 服务与工具状态

真实检查确认 PostgreSQL 客户端工具为 16.14，后端、Nginx 和 PostgreSQL 均处于 active 状态，后端以 `knowledge-workbench` 账号运行。备份前业务服务和 readiness 正常。

## 6. 数据库真实备份结果

真实执行 `deploy/scripts/backup-native.sh`：

- `backup_exit_code=0`
- PostgreSQL custom-format dump：成功
- 备份目录：`/var/backups/enterprise-knowledge-workbench/stage57b/20260727T044659Z`
- database dump 大小：99,201 字节
- 备份目录权限：`700`
- 备份文件权限：`600`
- 所有者：`knowledge-workbench:knowledge-workbench`

没有恢复、覆盖或写入当前业务数据库 `manufacturing_knowledge_workbench`。

## 7. 上传文件真实备份结果

- uploads 归档：成功
- uploads 归档大小：354 字节
- 上传源文件数量：2
- 上传源文件总大小：104 字节
- 正式上传目录未被修改或覆盖

## 8. manifest 与 SHA-256 结果

- manifest：生成成功，478 字节
- SHA-256 文件：生成成功，195 字节
- SHA-256 真实校验：**PASS**
- `pg_restore --list`：通过
- uploads tar 归档读取检查：通过
- `verify_exit_code=0`
- 校验输出：`Backup verification passed`

第一次以 `knowledge-workbench` 从用户个人目录 `/home/ziyuanhuang` 发起校验时出现：

```text
find: Failed to restore initial working directory: Permission denied
```

该错误来自受限服务账号无权返回用户个人目录，不是备份损坏。将工作目录切换到 `/opt/enterprise-knowledge-workbench/current` 后重新执行，真实校验通过。

## 9. 应用账号权限验证

使用 `knowledge_app` 执行自动隔离恢复脚本时，`createdb` 返回：

```text
permission denied to create database
```

- `restore_exit_code=1`
- `knowledge_app` 不具有 `CREATEDB` 权限
- 没有为了验收提升应用账号权限
- 没有修改数据库角色或密码
- 隔离恢复改由 Ubuntu 本机 PostgreSQL 管理员执行

该拒绝符合最小权限原则，不是最终隔离恢复失败。

## 10. PostgreSQL 管理员隔离恢复结果

Ubuntu 本机 `postgres` 管理员创建了本次专用临时数据库：

```text
workbench_restore_verify_20260727T045230Z
```

安全检查确认名称以 `workbench_restore_verify_` 开头、与业务数据库不同且由本次验收创建。使用真实 database dump 执行 `pg_restore` 后：

- `temporary_database_connection=ok`
- source table count：20
- restored table count：20
- Prisma migration table count：1
- public schema 和关键项目表结构验证通过
- 未打印用户、日志、文件或其他业务表实际行内容
- 没有恢复到或修改 `manufacturing_knowledge_workbench`
- 没有修改 `knowledge_app` 权限

## 11. 上传文件临时恢复结果

上传归档只恢复到本次创建的临时目录：

```text
/var/tmp/workbench_restore_verify_uploads.h4G7p2
```

- 归档绝对路径和 `..` 路径安全检查：通过
- source file count：2
- restored file count：2
- source total bytes：104
- restored total bytes：104
- 文件数量和总字节数完全一致
- 没有覆盖或写入正式 uploads 目录
- 没有打印文件名或文件内容

## 12. 验收前后健康状态

验收完成和清理后真实结果：

- `enterprise-knowledge-workbench-backend.service`：`active`
- `health_check=ok`
- `readiness_check=ok`
- `health_check_after_cleanup=ok`
- `readiness_check_after_cleanup=ok`
- 当前业务数据库保持可连接
- 正式上传目录保持存在且未被验收改写

## 13. 临时资源清理结果

- 临时数据库已删除
- `remaining_temporary_databases`：无输出
- 临时上传恢复目录已删除
- `temporary_directory_cleanup=ok`
- 临时 `backup-stage57b.env` 已删除
- 临时 `.pgpass-stage57b` 已删除
- `temporary_credentials_cleanup=ok`
- `/var/tmp/stage57b-scripts` 临时传输目录已删除

清理只针对本次明确创建的临时数据库、临时恢复目录、临时凭据文件和传输目录，没有删除业务数据库、正式 uploads 或备份根目录。

## 14. 测试备份处理

真实验收备份选择保留：

```text
/var/backups/enterprise-knowledge-workbench/stage57b/20260727T044659Z
```

该目录包含真实数据库和上传文件数据，属于敏感备份。目录权限为 `700`，备份文件权限为 `600`，所有者为 `knowledge-workbench:knowledge-workbench`；只允许受控管理员访问，后续必须纳入公司备份加密、异地复制、保留和销毁策略。

## 15. 当前部署版本差异

Ubuntu 当前部署版本最初不包含 Stage 57 新增的三个脚本，首次执行出现：

```text
No such file or directory
backup_exit_code=127
```

之后仅将以下脚本从 Mac 源码目录安全传输并安装到当前 Ubuntu 部署目录：

- `backup-native.sh`
- `verify-native-backup.sh`
- `restore-native-verification.sh`

脚本语法检查及后续真实执行通过。该情况说明：

- Ubuntu 部署版本曾落后于 Mac 源码版本；
- 正式发布必须通过标准 release 流程包含三个脚本；
- 不应长期依赖人工复制脚本；
- 本次没有执行 Git commit 或 Git push。

## 16. 秘密与权限安全检查

- 没有在截图或报告中输出数据库密码
- 没有输出完整 `DATABASE_URL`
- 没有输出 PGPASSFILE 内容
- 临时凭据文件已清理
- 没有修改数据库密码
- 没有提升 `knowledge_app` 权限
- 没有输出 Token、Secret、私钥或上传文件业务内容

## 17. 实际执行命令与真实结果摘要

| 命令或操作 | 真实结果 |
| --- | --- |
| `uname -a` | Ubuntu 24.04 LTS，aarch64 |
| `pg_dump --version` / `pg_restore --version` / `psql --version` | PostgreSQL 16.14 |
| `systemctl` 检查 backend、Nginx、PostgreSQL | 均为 active |
| `deploy/scripts/backup-native.sh` | 退出码 0，database dump、uploads 归档、manifest、SHA-256 均生成 |
| `deploy/scripts/verify-native-backup.sh` | 退出码 0，SHA-256、`pg_restore --list`、tar 检查通过 |
| 应用账号执行隔离恢复 | `createdb` 权限拒绝，退出码 1；保持最小权限，未提权 |
| PostgreSQL 管理员创建临时数据库并执行 `pg_restore` | 成功，源与恢复表数量均为 20 |
| Prisma migration 表检查 | 1 张，验证通过 |
| uploads 临时恢复 | 成功，源与恢复均为 2 个文件、104 字节 |
| 临时数据库、目录和凭据清理 | 全部完成 |
| 验收后 backend、health、readiness | 全部正常 |

## 18. 未执行或未修改事项

- 未恢复或修改当前业务数据库
- 未覆盖或修改正式上传目录
- 未修改 PostgreSQL 角色、密码或 Linux/SSH 凭据
- 未启用 systemd 定时备份
- 未执行 Prisma reset、db push、Git commit、Git push 或 Stage 58

## 19. 已知风险

- 当前 Ubuntu release 曾缺少 Stage 57 脚本，下一次正式发布必须修复 release 内容一致性；
- 当前保留备份含真实业务数据，必须持续按敏感数据管理；
- 应用账号按设计不能创建数据库，后续真实恢复演练仍需要 PostgreSQL 管理员或公司批准的专用恢复角色；
- systemd timer 尚未经过公司管理员审核和启用。

## 20. 公司管理员后续事项

1. 正式公司环境建立公司专用备份账号。
2. 配置公司密码库、备份加密和密钥轮换。
3. 通过标准 release 流程包含 Stage 57 三个脚本。
4. 审核后启用 systemd 定时备份。
5. 将备份复制到与生产主机分离的受控存储。
6. 按敏感数据策略管理当前保留的真实验收备份。
7. 至少每季度执行一次恢复演练。

## 21. 最终结论

**PASS**

数据库真实备份、上传文件真实备份、manifest、SHA-256、`pg_restore --list`、PostgreSQL 管理员隔离恢复、上传文件临时恢复和临时资源安全清理均已真实完成。源与恢复后的表数量、文件数量和文件总字节数一致，当前业务数据库未被修改，正式 uploads 未被覆盖，业务服务在验收后保持正常运行。
