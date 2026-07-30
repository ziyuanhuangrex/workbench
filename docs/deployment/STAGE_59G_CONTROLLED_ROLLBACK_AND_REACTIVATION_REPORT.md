# Stage 59G 受控真实 rollback 与 final6-r3 重新激活验收报告

## 1. Stage 59G 目标

本阶段目标是使用受信任的 `rollback.sh` 在已安装 release 之间完成真实回滚，再正式重新激活 `stage59-local-20260728-final6-r3`，并证明服务、数据、上传文件、迁移状态和权限全程不变。本阶段不修改 release 内容、不构建新 artifact，也不开始 Stage 60。

## 2. 当前状态

- current：`/opt/enterprise-knowledge-workbench/releases/stage59-local-20260728-final6-r3`
- backend：active
- readiness_exit_code=0
- current 未被修改。
- 未执行真实 rollback。
- 未执行 final6-r3 重新激活。
- 数据库和 uploads 未被修改。

## 3. rollback 工具与只读检查

使用的 trusted 脚本：

- `/var/tmp/stage59-acceptance-final6-r3/deploy/scripts/rollback.sh`
- `/var/tmp/stage59-acceptance-final6-r3/deploy/scripts/wait-for-native-service-activation.sh`

真实只读检查结果：

- `rollback_bash_n=0`
- `wait_bash_n=0`
- `trusted_rollback_contract_read_only_check=PASS`
- 用法：`rollback.sh <existing-release-id>`

## 4. rollback 工具契约

根据脚本的参数解析和控制流程，`rollback.sh` 支持指定任意已安装且不是当前版本的 release ID。它会验证 release ID 以及 releases 根目录边界，创建临时符号链接后通过 Node `rename` 原子切换 current，重启 systemd，并调用统一激活等待检查验证 systemd active、health 和 readiness。

目标激活失败时，脚本会切回切换前 release 并再次验证恢复状态；恢复成功输出 `PREVIOUS_RELEASE_RECOVERY=PASS`，恢复失败输出 `PREVIOUS_RELEASE_RECOVERY=FAILED`。脚本不执行 database migration down，也不删除任何 release。理论上 initial 与 final6-r3 可以双向切换，但目标必须先通过 trusted policy。

## 5. 实际使用的 trusted 脚本

本轮只读检查使用上述 `rollback.sh` 和 `wait-for-native-service-activation.sh`。两者均通过 `bash -n`，未执行 rollback、激活等待、systemd 重启或 current 切换。

## 6. rollback 前 current、服务和数据基线

已记录的基线为 current 指向 final6-r3，backend active，readiness 退出码为 0；current 没有变化。由于 initial policy 门禁失败，未继续执行完整 rollback 前门禁或真实切换。

## 7. 已验证备份复核

本轮没有读取或修改凭据文件，也没有执行数据库或文件恢复。此前已验证的发布前备份仍为：

`/var/backups/enterprise-knowledge-workbench/stage59-pre-release/20260728T023754Z`

## 8. 已安装候选 release

以下检查真实通过，两个目录均存在且不是符号链接：

- `/opt/enterprise-knowledge-workbench/releases/20260724-initial`
- `/opt/enterprise-knowledge-workbench/releases/stage59-local-20260728-final6-r3`

## 9. initial policy 检查结果

真实退出码：

- `initial_required_list_exit_code=1`
- `initial_pnpm_policy_exit_code=0`
- `initial_required_list_match_exit_code=1`
- `initial_pnpm_policy_match_exit_code=1`

initial 已存在的 required entries：`dist`、`backend/dist`、`backend/package.json`、`backend/pnpm-lock.yaml`、`backend/pnpm-workspace.yaml`、`backend/prisma/schema.prisma`、`backend/prisma/migrations`、`deploy/scripts/preflight.sh`、`deploy/scripts/release.sh`、`deploy/scripts/rollback.sh`、`deploy/scripts/backup-native.sh`、`deploy/scripts/verify-native-backup.sh`、`deploy/scripts/restore-native-verification.sh`、`deploy/scripts/check-runtime-health.sh`、`deploy/scripts/collect-safe-diagnostics.sh`、`deploy/systemd`、`deploy/nginx`、`deploy/env/*.example`、`docs/deployment`。

initial 缺少：

- `deploy/RELEASE_REQUIRED_FILES.txt`
- `deploy/RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt`
- `deploy/scripts/verify-native-deployment.sh`
- `deploy/scripts/build-native-release-artifact.sh`
- `deploy/scripts/verify-native-release-artifact.sh`
- `deploy/scripts/check-release-archive-metadata.js`
- `deploy/scripts/normalize-native-release-permissions.sh`
- `deploy/scripts/wait-for-native-service-activation.sh`

## 10. final6-r3 compatibility

真实结果：

- `final_required_list_match_exit_code=0`
- `final_pnpm_policy_match_exit_code=0`
- `FINAL6_R3_REACTIVATION_COMPATIBILITY=PASS`

这证明若 initial rollback 成功，当前工具能够再切回 final6-r3；但 initial 本身无法通过切换前门禁。

## 11. 最终只读检查结论

- `compatibility_failed=1`
- `ROLLBACK_TARGET_POLICY_COMPATIBILITY=FAILED`
- current 仍为 final6-r3。
- backend 仍为 active。
- `readiness_exit_code=0`。

## 12. rollback 到 initial 的完整结果

真实 rollback 未执行，因此没有 rollback 退出码、激活等待轮次、`ACTIVATION_VERIFICATION` 或恢复分支结果。不得将“未执行 rollback”描述为“rollback 失败后恢复成功”。

## 13. 为什么没有执行 rollback

`rollback.sh` 在 atomic switch 之前检查 target required-files list、target pnpm policy 和 required entries。initial 不满足这些要求；若直接调用也只会安全失败。按照 Stage 59G 规则，在已知门禁失败后停止，没有执行实际 rollback。

## 14. initial 激活后验收

未执行 initial 激活，因此没有 initial 状态下的 process cwd、health、readiness、frontend 或数据采集结果。没有运行旧版本 migration down、reset、db push 或 seed。

## 15. final6-r3 重新激活

未执行 initial rollback，故未进入 final6-r3 重新激活步骤。没有调用 release.sh、没有覆盖现有 final6-r3、没有手工切换 current 或重写 systemd。

## 16. 最终 current 和服务

最终仍为 Stage 59F 已验收状态：current 指向 final6-r3，backend active，readiness 退出码为 0。由于本阶段未执行切换，不新增 health/readiness/frontend 验证结果。

## 17. 数据和迁移

本阶段未执行数据库操作，未修改 uploads。Stage 59F 已确认的 uploads、public table 和 successful migration 基线保持适用，但本报告不把它们冒充为 rollback 后新采集结果。

## 18. final6-r3、initial 和备份保留

final6-r3、initial 和已验证发布前备份均未删除。没有清理任何失败 release 或运维证据。

## 19. 权限和身份访问

本阶段没有修改权限、systemd、Nginx、真实环境文件、Linux/PostgreSQL 密码或 SSH key。Stage 59F 已验收的权限和运行身份状态保持不变。

## 20. 实际执行的命令

只读契约检查包括：

```bash
bash -n /var/tmp/stage59-acceptance-final6-r3/deploy/scripts/rollback.sh
bash -n /var/tmp/stage59-acceptance-final6-r3/deploy/scripts/wait-for-native-service-activation.sh
```

并检查两个脚本的 usage/参数解析、候选 release 目录存在性及非符号链接属性。未执行 SSH、SCP、rollback、release、服务重启或手工 current 切换。

## 21. 每条命令的真实退出码

- `rollback_bash_n=0`
- `wait_bash_n=0`
- `initial_required_list_exit_code=1`
- `initial_pnpm_policy_exit_code=0`
- `initial_required_list_match_exit_code=1`
- `initial_pnpm_policy_match_exit_code=1`
- `final_required_list_match_exit_code=0`
- `final_pnpm_policy_match_exit_code=0`
- 目录存在性/非符号链接检查：通过。
- `compatibility_failed=1`

## 22. 必须保留的 Stage 59 历史失败过程

Stage 59 历史报告中的 pnpm ignored builds、final5 权限失败、final6-r1/final6-r2 metadata/bootstrap/激活失败、No route to host、Permission denied、backup verifier cwd 问题，以及 `pnpm exec prisma migrate status` 只读目录问题均保留。本报告不改写这些历史结果。

## 23. 未执行事项与已知风险

未执行真实 rollback、initial 激活、final6-r3 重新激活和相关切换后数据验证。主要风险是 initial 为可信发布策略建立前生成的 legacy release，不能直接作为当前严格 rollback policy 的目标。

## 24. 后续建议

下一阶段应为 Stage 59H：旧版 release 可信兼容基线与受控回滚策略。建议在源代码中设计并验证显式 legacy rollback policy：登记允许的 legacy release ID，使用独立 trusted legacy required-files policy，为 initial 的关键运行文件、lockfile、Prisma schema/migrations 和构建产物建立固定 SHA-256 基线；legacy 模式必须显式启用且不能自动降级，普通现代 release 继续使用当前严格 policy。具体方案尚未执行，不能宣称已经解决。

## 25. 禁止事项确认

本轮未执行手工 `ln -s`、向 initial 复制缺失脚本、修改 initial pnpm policy、放宽权限、删除或重建 initial、修改 systemd/Nginx、migration down、Prisma reset、db push、seed、数据库或 uploads、真实 env、final6-r3、Git commit/push 或 Stage 60。

## 26. 结论

**BLOCKED**

原因：`20260724-initial` 是 Stage 59 可信发布策略建立前生成的 legacy release，不包含当前 required-files 清单，pnpm policy 也与当前策略不一致。trusted `rollback.sh` 在修改 current 前正确阻止了不兼容目标。final6-r3 当前仍处于健康激活状态，没有发生服务或数据破坏。整体 Stage 59 尚不能关闭；本轮不开始 Stage 59H 或 Stage 60。
