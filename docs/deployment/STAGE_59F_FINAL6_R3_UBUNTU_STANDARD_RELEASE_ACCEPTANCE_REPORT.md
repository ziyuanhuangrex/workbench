# Stage 59F：final6-r3 Ubuntu 标准发布与真实激活等待验收报告

## 1. Stage 59F 目标

将固定的 final6-r3 三件套和完整可信 bootstrap 传输到 Ubuntu，在制品、备份、运行状态和数据基线全部通过后执行一次标准 release，真实验证 Stage 59E 的激活等待。本阶段只允许验证标准发布成功，不执行真实 rollback，不开始 Stage 60。

首次执行时 Mac 本地门禁通过，但执行环境无法路由到 `192.168.64.3:22`，退出 255。用户恢复 Ubuntu 和 SSH 后继续同一个 Stage 59F：网络路由已恢复，但 Codex 沙箱没有可用的非交互 SSH 认证，返回 `Permission denied (publickey,password)`，退出 255。随后用户改用 Mac 普通终端，通过交互式密码成功登录并完成全部受控验收。用户没有修改密码或 SSH key，没有使用 `sshpass`，也没有把密码写入聊天、报告或项目。前两次失败保留为完整过程证据，不被最终成功覆盖。

## 2. final6-r3 artifact 信息

- release ID：`stage59-local-20260728-final6-r3`
- artifact：`.release-artifacts/stage59-local-20260728-final6-r3/enterprise-knowledge-workbench-stage59-local-20260728-final6-r3.tar.gz`
- checksum：同目录 `.sha256`
- manifest：同目录 `.manifest`
- 大小：627006 字节
- SHA-256：`d8f3feee546042b502222e7284d2e1c4da316710449041e49ec852c53b85abc2`
- manifest：`release_id`、`result=success`、artifact SHA、权限策略、xattr 策略、metadata scan、trusted bootstrap、activation wait policy、60 秒总超时和 2 秒轮询字段均存在。

## 3. 本地传输前检查

真实结果：

- artifact、checksum、manifest 均存在。
- checksum 文件验证：`OK`。
- manifest 的 release ID、result 和 artifact SHA 与实际文件一致。
- `RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt` 中全部文件存在。
- release、rollback、激活等待、验证器、权限归一化、构建器及 Stage 57/58 运维脚本 `bash -n` 均退出 0。
- metadata checker `node --check` 退出 0。
- metadata checker 输出 `ARCHIVE_EXTENDED_METADATA_SCAN=PASS`。
- trusted verifier 输出 `RELEASE_ARTIFACT_VERIFICATION=PASS`。
- 本地总门禁输出 `LOCAL_PREFLIGHT=PASS`。

没有把 `.env`、backend.env、frontend.env、`.pgpass`、uploads、backups、数据库 URL、密码或 Token 加入传输内容。

## 4. Ubuntu bootstrap 完整性

用户在 Mac 普通终端成功建立交互式 SSH 后，安全创建并使用 `/var/tmp/stage59-acceptance-final6-r3`。目录 mode 为 `700`，owner 为 `ziyuanhuang:ziyuanhuang`。三件套和完整 trusted bootstrap 保持相对目录结构传输，输出：

- `STAGE59F_TRANSFER_COMMAND=PASS`
- `STAGE59F_TRANSFER=PASS`
- `bootstrap_missing=0`

传输未包含 env、密码、数据库 URL、uploads、backups 或其他真实凭据。

## 5. SHA-256 结果

Mac 本地：`enterprise-knowledge-workbench-stage59-local-20260728-final6-r3.tar.gz: OK`，实际 SHA 与 manifest 一致。

Ubuntu：checksum 验证为 `OK`，artifact 大小 627006 字节，实际 SHA-256 为 `d8f3feee546042b502222e7284d2e1c4da316710449041e49ec852c53b85abc2`，与 checksum 和 manifest 一致。

## 6. metadata/PAX/xattr 结果

Mac 本地结构化扫描：`ARCHIVE_EXTENDED_METADATA_SCAN=PASS`；trusted verifier 也通过。

Ubuntu 真实检查结果：

- 所有 bootstrap shell 语法检查通过。
- metadata checker 语法检查通过。
- `TAR_WARNINGS=NONE`。
- `APPLE_SIDECAR_CHECK=CLEAN`。
- `PROHIBITED_PATH_CHECK=CLEAN`。
- `ARCHIVE_EXTENDED_METADATA_SCAN=PASS`。
- `RELEASE_ARTIFACT_VERIFICATION=PASS`。
- `STAGE59F_UBUNTU_ARTIFACT_GATE=PASS`。

artifact 内 `backend/pnpm-workspace.yaml` 和激活等待脚本均通过外部可信基线比较。

## 7. 发布前 current 和服务状态

用户在 Ubuntu 发布前重新采集实时状态：

- current：`/opt/enterprise-knowledge-workbench/releases/20260724-initial`。
- final6-r3 目标 release 目录不存在。
- backend：active/running。
- direct health：退出 0。
- Nginx health：退出 0。
- readiness：退出 0。
- frontend：首页退出 0。

以上结果构成发布前实时门禁，不再依赖最近已知状态推断。

## 8. 发布前备份复核

本轮真实复核 `/var/backups/enterprise-knowledge-workbench/stage59-pre-release/20260728T023754Z`：

- 路径位于批准的 `stage59-pre-release` 根下，安全检查通过。
- database dump、uploads archive、SHA 文件和 manifest 各 1 个。
- 备份文件 mode 为 `600`。
- owner 为 `knowledge-workbench:knowledge-workbench`。

第一次运行 verifier 时，service user 无法进入当前工作目录 `/home/ziyuanhuang`，因此失败；该结果不是备份损坏。切换到 `/opt/enterprise-knowledge-workbench/current` 后重试，输出 `Backup verification passed`，`backup_verify_retry_exit_code=0`、`PRE_RELEASE_BACKUP_VERIFICATION=PASS` 和 `STAGE59F_PRE_RELEASE_GATE=PASS`。

没有读取、source 或修改仍含占位符的 `/etc/enterprise-knowledge-workbench/backup.env`，没有创建新备份，也没有输出凭据。

## 9. uploads、表和 migration 基线

发布前 Ubuntu 实时基线：uploads 2 个文件/104 字节，public table 20，成功应用 migration 26。基线采集未输出 DATABASE_URL 或数据库密码。

## 10. 标准 release 完整结果

全部 artifact、bootstrap、metadata、状态和备份门禁通过后，用户调用 trusted bootstrap 中的标准 `release.sh`。`DB_BACKUP_CONFIRMED=yes` 只作用于本次 release 命令，没有写入真实环境文件。

真实输出包括：

- `ACTIVATION_WAIT_CONFIG=PASS`。
- artifact verifier 再次通过。
- pnpm frozen install 成功。
- 获准依赖安装脚本成功。
- Prisma Client generate 成功。
- `26 migrations found`。
- `No pending migrations to apply`。
- `RELEASE_PERMISSION_NORMALIZATION=PASS`。
- `PRE_ACTIVATION_PERMISSION_CHECK=PASS`。

## 11. 激活等待每轮关键状态

Ubuntu 真实激活等待状态：

| 尝试 | service | health | readiness |
| --- | --- | --- | --- |
| 1 | active | pending | pending |
| 2 | active | pass | pass |

随后输出：

- `ACTIVATION_HEALTH_CHECK=PASS`
- `ACTIVATION_READINESS_CHECK=PASS`
- `ACTIVATION_VERIFICATION=PASS`

attempt 1 的短暂 pending 没有触发过早恢复，Stage 59E 的慢启动等待修复获得 Ubuntu 真实验证。

## 12. release 退出码

`release_exit_code=0`。最终输出 `Release stage59-local-20260728-final6-r3 activated successfully` 和 `STAGE59F_STANDARD_RELEASE=PASS`。

## 13. previous recovery 是否触发

未触发。新版本在总超时内通过激活验证，日志中没有 `PREVIOUS_RELEASE_RECOVERY=PASS` 或 `PREVIOUS_RELEASE_RECOVERY=FAILED`。本阶段没有执行真实 rollback。

## 14. 发布后 current

发布后 current 精确指向 `/opt/enterprise-knowledge-workbench/releases/stage59-local-20260728-final6-r3`。final6-r3 当前处于激活状态，没有手工修改 current。

## 15. systemd、health、readiness 和 frontend

发布后真实结果：

- `ActiveState=active`
- `SubState=running`
- `Result=success`
- `ExecMainStatus=0`
- direct health：退出 0
- Nginx health：退出 0
- readiness：退出 0
- frontend：首页退出 0
- process cwd：`/opt/enterprise-knowledge-workbench/releases/stage59-local-20260728-final6-r3/backend`

systemd WorkingDirectory 与进程实际 cwd 均解析到 final6-r3。

## 16. 发布后数据一致性

发布后 uploads 仍为 2 个文件/104 字节，public table 仍为 20，成功应用 migration 仍为 26，与发布前完全一致。

第一次使用 `pnpm exec prisma migrate status` 时，pnpm 尝试在只读 release 中创建临时文件，因 EACCES 退出；该失败不是数据库或 migration 失败，也没有放宽 release 权限。改为直接运行已安装的 `./node_modules/.bin/prisma migrate status` 后输出 `26 migrations found` 和 `Database schema is up to date!`，`direct_prisma_status_exit_code=0`、`PENDING_MIGRATION_CHECK=PASS`、`STAGE59F_POST_RELEASE_GATE=PASS`。

## 17. 权限与身份访问检查

final6-r3 Ubuntu 权限与身份访问真实结果：

- release root：`751 root:knowledge-workbench`
- backend：`750 root:knowledge-workbench`
- backend main/config-check：`640`
- node_modules：`750`
- deploy scripts：`750`
- dist：`755`
- dist/index.html：`644`
- `knowledge-workbench` 后端访问通过
- `www-data` 前端 dist 访问通过
- `nobody` 读取 backend runtime 被拒绝
- Stage 57、58、59 全部要求的运维脚本存在

权限符合 Stage 59C 策略，未通过手工 chmod 修补已安装 release。

## 18. 实际执行的命令

Mac 本地执行：

```bash
(cd .release-artifacts/stage59-local-20260728-final6-r3 && shasum -a 256 -c enterprise-knowledge-workbench-stage59-local-20260728-final6-r3.sha256)
node deploy/scripts/check-release-archive-metadata.js <final6-r3-artifact>
deploy/scripts/verify-native-release-artifact.sh <artifact> <checksum> <manifest>
bash -n <各相关脚本>
node --check deploy/scripts/check-release-archive-metadata.js
```

首次 SSH 连通性探测使用非交互 BatchMode、8 秒连接超时和临时 known-hosts 文件，目标为用户前序验收中对应的 `ziyuanhuang@192.168.64.3`。retry 时 Codex 沙箱仍因 password 交互能力缺失而被认证拒绝。用户随后在 Mac 普通终端执行 `ssh ziyuanhuang@192.168.64.3`，在终端提示中自行输入密码并成功登录；密码没有进入命令文本、聊天、报告或项目。

用户在 Mac/Ubuntu 终端按 Stage 59F 顺序实际执行：安全选择验收目录、使用 `COPYFILE_DISABLE=1` 与当前 tar 支持的 `--no-xattrs`/`--no-mac-metadata` 组装传输内容、SCP、Ubuntu bootstrap/语法/SHA/metadata/verifier 门禁、发布前状态和数据基线、指定备份复核、单次 `DB_BACKUP_CONFIRMED=yes` 标准 release、激活等待观察、发布后 systemd/health/frontend/data/权限/身份检查。报告仅记录用户返回的真实输出，不补写未提供的秘密参数。

## 19. 每条命令的真实结果

| 检查 | 真实结果 |
| --- | --- |
| 三件套存在性 | PASS |
| 本地 checksum | `OK`，退出 0 |
| manifest 固定字段 | PASS |
| bootstrap 文件存在性 | PASS |
| 相关 shell `bash -n` | 全部退出 0 |
| metadata checker `node --check` | 退出 0 |
| 本地 metadata scan | `ARCHIVE_EXTENDED_METADATA_SCAN=PASS` |
| 本地 trusted verifier | `RELEASE_ARTIFACT_VERIFICATION=PASS` |
| 本地总门禁 | `LOCAL_PREFLIGHT=PASS` |
| 首次 SSH 探测 | `ssh: connect to host 192.168.64.3 port 22: No route to host` |
| 首次 SSH 探测退出码 | 255 |
| retry SSH（`ziyuanhuang`） | `Permission denied (publickey,password)`，退出 255 |
| retry SSH（默认 `huangziyuan`） | `Permission denied (publickey,password)`，退出 255 |
| retry 网络路由/主机握手 | 已恢复；失败点已从路由变为用户认证 |
| Mac 普通终端交互式 SSH | 登录成功；未修改密码/key，未使用 sshpass，未记录密码 |
| 远端验收目录 | `/var/tmp/stage59-acceptance-final6-r3`，mode 700，owner `ziyuanhuang:ziyuanhuang` |
| 传输 | `STAGE59F_TRANSFER_COMMAND=PASS`、`STAGE59F_TRANSFER=PASS` |
| Ubuntu bootstrap | `bootstrap_missing=0`，脚本语法全部通过 |
| Ubuntu checksum | `OK`，627006 字节，SHA 与 manifest 一致 |
| GNU tar / sidecar / 路径 | `TAR_WARNINGS=NONE`、sidecar CLEAN、prohibited path CLEAN |
| Ubuntu metadata | `ARCHIVE_EXTENDED_METADATA_SCAN=PASS` |
| Ubuntu trusted verifier | `RELEASE_ARTIFACT_VERIFICATION=PASS` |
| Ubuntu artifact 总门禁 | `STAGE59F_UBUNTU_ARTIFACT_GATE=PASS` |
| 发布前状态门禁 | current、service、health/readiness/frontend、target 不存在均通过 |
| 发布前数据基线 | uploads 2/104、table 20、migration 26 |
| 第一次备份 verifier | 因 `/home/ziyuanhuang` 对 service user 不可进入而失败；非备份损坏 |
| 备份 verifier retry | `Backup verification passed`，退出 0 |
| 发布前总门禁 | `PRE_RELEASE_BACKUP_VERIFICATION=PASS`、`STAGE59F_PRE_RELEASE_GATE=PASS` |
| 标准 release | `STAGE59F_STANDARD_RELEASE=PASS`，退出 0 |
| 激活等待 | attempt 1 pending；attempt 2 health/readiness pass；最终 PASS |
| previous recovery | 未触发 |
| 发布后 current | final6-r3 |
| 发布后服务与端点 | systemd success，health/readiness/frontend 全部退出 0 |
| 发布后数据 | 与发布前完全一致 |
| 第一次 migration status | `pnpm exec` 因只读 release 临时文件 EACCES 失败；非数据库失败 |
| direct Prisma status | schema up to date，退出 0，`PENDING_MIGRATION_CHECK=PASS` |
| 发布后总门禁 | `STAGE59F_POST_RELEASE_GATE=PASS` |
| 权限和身份 | 权限策略、service/Nginx 访问和 nobody 拒绝全部符合预期 |

临时 known-hosts 文件已清理，没有修改用户真实 SSH 配置。用户交互式登录没有修改密码或 SSH key，没有使用 `sshpass`，也没有把密码或其他秘密写入报告。

## 20. 未执行事项

- 未执行真实 rollback；整体 Stage 59 尚未最终关闭。
- 未开始 Stage 59G；下一阶段应独立执行受控真实 rollback 与 final6-r3 重新激活验收。
- 未开始 Stage 60。
- 未修改真实 backend.env、frontend.env、permanent backup.env、密码或 SSH key。
- 未执行 Prisma reset、db push、seed 或破坏性数据库操作。
- 未删除旧 release、final5、final6-r1、final6-r2 失败证据、数据库或 uploads。
- 未手工修补已安装的 final6-r3。
- 未执行 Git commit、Git push 或 Docker。

## 21. 已知风险

1. final6-r3 当前处于激活状态；在真实 rollback 验收前应保留 previous 和所有失败 release，不做清理。
2. Stage 59F 只验证标准发布成功，没有验证真实 rollback 和 final6-r3 重新激活，因此整体 Stage 59 尚未最终关闭。
3. permanent backup.env 仍含占位符；本阶段仅复核指定既有备份，没有依赖该文件新建备份。
4. 第一次 backup verifier 和 migration status 的失败都与受控目录权限有关，不是备份、数据库或 migration 损坏；后续运维应从允许 service user 进入的工作目录调用备份 verifier，并直接调用安装后的 Prisma CLI，不能放宽只读 release 权限。
5. artifact 来自报告中已记录的 dirty working tree；正式公司制品仍应从审核后的 clean commit 构建并签名。

## 22. 结论

**PASS**

Mac 本地和 Ubuntu 的 final6-r3 artifact、SHA-256、trusted bootstrap、GNU tar/PAX/xattr、脚本语法和可信版本比较全部通过；指定发布前备份复核通过；标准 release 退出 0。真实激活等待在 attempt 1 保持 pending、attempt 2 通过 health/readiness，没有触发 previous recovery，证明 Stage 59E 的慢启动等待修复有效。final6-r3 当前处于激活状态，systemd、health、readiness、frontend、数据、权限和运行身份检查全部通过。

首次 `No route to host` 和第二次 `Permission denied` 仍保留为过程证据；用户最终通过 Mac 普通终端交互式输入密码完成验收，没有泄露或修改凭据。Stage 59F 已通过真实 Ubuntu 标准发布验收。由于尚未执行真实 rollback，整体 Stage 59 尚未最终关闭；下一阶段应为 Stage 59G，但本轮不开始 Stage 59G 或 Stage 60。
