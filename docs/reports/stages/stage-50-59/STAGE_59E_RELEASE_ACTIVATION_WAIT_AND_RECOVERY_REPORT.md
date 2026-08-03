# Stage 59E：原生发布激活等待、健康探测重试与失败恢复加固报告

## 1. Stage 59E 目标

修复原生发布在 systemd 重启后把短暂 connection refused 误判为最终失败的问题。release 和 rollback 统一使用可配置的总超时轮询，要求 systemd active、health 和 readiness 同时成功；超时后才恢复 previous，并再次验证 previous。未修改业务代码、数据库、schema、migration、seed、uploads 或真实环境，也未自动发布 Ubuntu。

## 2. final6-r2 Ubuntu 失败证据

final6-r2 在 Ubuntu 的 SHA-256、trusted bootstrap、PAX/xattr、权限归一化、pre-activation identity check、pnpm frozen install、Prisma Client generate、26 个 migration 和备份门禁均通过。systemd 重启后第一次请求出现：`curl: (7) Failed to connect to 127.0.0.1 port 3000`，随后 `Activation verification failed; restoring previous release.`

previous current `/opt/enterprise-knowledge-workbench/releases/20260724-initial` 自动恢复，backend active/running，direct health、Nginx health 和 readiness 均退出 0。失败 release `/opt/enterprise-knowledge-workbench/releases/stage59-local-20260727-final6-r2` 保留。发布前备份位于 `/var/backups/enterprise-knowledge-workbench/stage59-pre-release/20260728T023754Z`；数据未变化：uploads 2 个文件/104 字节，public table 20，applied migration 26。

## 3. curl retry 行为根因

旧实现把 `systemctl restart`、一次 active 检查和 `curl --retry 10 --retry-delay 2` 串成单次布尔链。curl 的 retry 不是应用启动总超时，也没有把 systemd 状态、health 和 readiness 作为统一状态机；本次 connection refused 在应用启动窗口内就触发了恢复。因此不能只增加 curl 参数。

## 4. 新激活等待算法

新增 `deploy/scripts/wait-for-native-service-activation.sh`。每轮先检查服务 active，再分别请求 health 和 readiness；每轮输出非敏感状态：`ACTIVATION_WAIT_ATTEMPT`、`ACTIVATION_SERVICE_STATE`、`ACTIVATION_HEALTH`、`ACTIVATION_READINESS`。三者同时成功才输出 `ACTIVATION_VERIFICATION=PASS`；超过总超时输出 `ACTIVATION_VERIFICATION=TIMEOUT` 并非零退出。

## 5. 总超时和轮询策略

默认值写入 manifest 和文档：

- `ACTIVATION_TIMEOUT_SECONDS=60`
- `ACTIVATION_POLL_INTERVAL_SECONDS=2`
- `CURL_CONNECT_TIMEOUT_SECONDS=2`
- `CURL_MAX_TIME_SECONDS=5`

所有值必须为正整数，并限制在脚本支持的上限内。每轮 sleep 不超过剩余总时间；脚本支持 `--check-config`，release/rollback 在切换前先验证配置。

## 6. connection refused 处理

请求失败、服务 inactive、非 2xx 和单次超时都只会产生 pending 状态并进入下一轮；curl 错误 stderr 在轮询中抑制，避免重复刷屏。没有使用 curl retry 作为唯一机制，最终只输出明确 timeout 摘要。

## 7. previous release 恢复验证

新 release 激活超时或 systemctl restart 失败时，原子恢复 previous current，重启服务并调用同一等待脚本。恢复成功输出 `PREVIOUS_RELEASE_RECOVERY=PASS`；恢复失败输出 `PREVIOUS_RELEASE_RECOVERY=FAILED` 并返回非零。失败新 release 始终保留，临时 current 链接在原子切换失败时清理。

## 8. rollback.sh 加固

rollback.sh 复用同一等待脚本，不再执行一次性 curl retry。目标旧 release 必须同时满足 current 指向目标、service active、health 和 readiness；验证失败时恢复回滚前 current 并再次验证。回滚目标和原版本都失败时不伪造成功。

## 9. 修改文件列表

新增：

- `deploy/scripts/wait-for-native-service-activation.sh`
- `docs/reports/stages/stage-50-59/STAGE_59E_RELEASE_ACTIVATION_WAIT_AND_RECOVERY_REPORT.md`

修改：

- `deploy/scripts/release.sh`
- `deploy/scripts/rollback.sh`
- `deploy/scripts/build-native-release-artifact.sh`
- `deploy/scripts/verify-native-release-artifact.sh`
- `deploy/RELEASE_REQUIRED_FILES.txt`
- `deploy/RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt`
- `docs/deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md`
- `docs/reports/stages/stage-50-59/STAGE_59D_RELEASE_METADATA_AND_TRUSTED_BASELINE_REPORT.md`
- `docs/REPORT_INDEX.md`

## 10. 本地慢启动成功测试

临时本机 HTTP server 让 health 在前几次失败、readiness 更晚成功；`SYSTEMCTL_BIN=/usr/bin/true` 模拟 active。等待脚本经历 pending 状态后输出 `ACTIVATION_VERIFICATION=PASS`，退出 0。第一次测试因沙箱禁止监听端口（`listen EPERM`），第二次夹具错误使用不存在的 `/bin/true`；改用真实存在的 `/usr/bin/true` 后测试通过。临时 server 和文件已清理。

## 11. 永久失败测试

使用 `CURL_BIN=/usr/bin/false` 和 2 秒总超时，health/readiness 始终失败；脚本输出 `ACTIVATION_VERIFICATION=TIMEOUT`，退出非零。没有误判成功。

## 12. previous 恢复成功/失败测试

隔离 release 模拟结果：

- 新版本慢启动：`RELEASE_SLOW_START_SUCCESS=PASS`，current 保持新 release。
- 新版本永久失败：`RELEASE_FAILURE_RECOVERY_SUCCESS=PASS`，current 恢复 previous，输出 `PREVIOUS_RELEASE_RECOVERY=PASS`，失败新 release 保留。
- 新版本与 previous 都失败：`RELEASE_FAILURE_RECOVERY_FAILED=PASS`，退出非零，输出 `PREVIOUS_RELEASE_RECOVERY=FAILED`，current 保持 previous。

回滚模拟同样通过：`ROLLBACK_SUCCESS=PASS`；回滚目标和原版本均失败时 `ROLLBACK_RECOVERY_FAILURE=PASS`。

## 13. final6-r3 artifact 信息

- release ID：`stage59-local-20260728-final6-r3`
- artifact：`.release-artifacts/stage59-local-20260728-final6-r3/enterprise-knowledge-workbench-stage59-local-20260728-final6-r3.tar.gz`
- manifest/checksum：同目录
- 大小：627006 字节
- Git commit：`7c271e11646d`
- working tree：dirty
- migration 数：26

修复原子切换临时链接复用问题后，旧候选目录 `stage59-local-20260728-final6-r3-pre-recovery-fix` 被保留作中间证据；最终指定 ID 的 r3 重新构建，未覆盖 final6-r2。

## 14. SHA-256

final6-r3 SHA-256：`d8f3feee546042b502222e7284d2e1c4da316710449041e49ec852c53b85abc2`。checksum 文件验证输出 `enterprise-knowledge-workbench-stage59-local-20260728-final6-r3.tar.gz: OK`，manifest 中 `result=success` 且哈希一致。

## 15. metadata 和 bootstrap 验证

final6-r3 构建输出 `RELEASE_ARTIFACT_BUILD=PASS` 和 `ARCHIVE_EXTENDED_METADATA_SCAN=PASS`；验证器输出 `RELEASE_ARTIFACT_VERIFICATION=PASS`。完整 bootstrap 正向验证通过；移除临时 `deploy/scripts/wait-for-native-service-activation.sh` 后退出 1，并明确指出 trusted baseline 缺失。required files、pnpm policy、release、rollback、权限归一化和等待脚本均执行外部可信版本比较。

所有相关 shell 脚本（preflight、release、rollback、Stage 57/58 运维脚本、构建器、验证器、权限归一化和等待脚本）`bash -n` 通过，metadata checker `node --check` 通过。final6-r3 前端 Vite 构建和后端 Nest 构建均成功；权限 fixture、pnpm 11.13.0 隔离安装 675 包、四个获准安装脚本和 Prisma Client 6.19.3 generate 均通过。`git diff --check` 退出 0。

## 16. 敏感信息检查

对本阶段脚本、清单、部署指南、Stage 59D/59E 报告和 manifest 执行敏感模式扫描。未发现真实密码、Token、Secret、私钥、Cookie、Authorization header、真实 env 或完整 DATABASE_URL。命中内容仅为历史报告中明确标注的 example 占位符或安全规则文本；临时测试配置和凭据未进入项目或 artifact。

## 17. 未执行事项

- 未 SSH、SCP、上传或部署 final6-r3 到 Ubuntu。
- 未修改 Ubuntu current、systemd、Nginx、PostgreSQL、真实 env、数据库、migration、seed 或 uploads。
- 未执行 Docker、Git commit 或 Git push。
- 未删除 final5、final6-r1、final6-r2 失败证据。
- 未开始 Stage 60。

## 18. 已知风险

1. final6-r3 尚未经过 Ubuntu 真实标准发布和 systemd 激活等待验收。
2. artifact 来自 dirty working tree，正式生产制品仍应从审核后的 clean commit 构建。
3. 本地使用 stub 验证恢复分支，真实 Ubuntu 的 systemd、runuser 和 Nginx 身份仍需人工验收。
4. 总超时参数需要根据公司环境的实际启动时间审核，过短会造成不必要恢复，过长会延迟故障发现。
5. SHA-256 不提供发布者身份认证，公司仍需签名和审批。

## 19. Ubuntu final6-r3 仍需执行的验收

1. 传输 final6-r3 三件套和完整 `RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt` 清单，保持目录结构。
2. 在 Ubuntu 验证 SHA-256、PAX/xattr、required files、pnpm policy 和激活等待脚本一致性。
3. 确认发布前数据库与 uploads 备份后执行标准 release，观察每轮 `ACTIVATION_WAIT_*` 状态。
4. 确认 systemd restart 后短暂 connection refused 不触发立即回滚，最终 health/readiness 都成功。
5. 若新版本超时，确认 previous 恢复输出 PASS；若 previous 也失败，确认输出 FAILED 且不伪造 current 成功。
6. 核对权限、current、前端首页、direct/Nginx health/readiness、数据库和 uploads 未变化。

## 20. 结论

**PASS WITH LIMITATIONS**

Stage 59E 已用统一总超时等待替代单次 curl retry，覆盖 systemd active、health、readiness、慢启动、永久失败、发布恢复和 rollback 恢复失败分支；final6-r3 构建、SHA-256、PAX/xattr、trusted bootstrap、权限、pnpm 和 Prisma 回归均通过。由于 final6-r3 尚未在 Ubuntu 真实发布，本阶段最高结论为 `PASS WITH LIMITATIONS`，本轮不得部署 final6-r3。
