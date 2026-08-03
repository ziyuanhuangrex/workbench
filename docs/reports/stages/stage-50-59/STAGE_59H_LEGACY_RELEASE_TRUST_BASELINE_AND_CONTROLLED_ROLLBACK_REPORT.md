# Stage 59H 旧版 release 可信兼容基线与受控回滚闭环报告

## 1. 目标与范围

Stage 59H 为策略建立前生成的 `20260724-initial` 建立独立、显式且默认关闭的可信兼容基线，并真实验证：

```text
stage59-local-20260728-final6-r3
  -> 20260724-initial
  -> stage59-local-20260728-final6-r3
```

本阶段没有修改 initial 或 final6-r3 的内容，没有发布 Stage 60F 业务代码，没有修改真实 env、数据库业务数据、uploads、systemd 或 Nginx，没有执行 migration down、Prisma reset、db push、seed、破坏性 SQL、手工符号链接、release 删除、备份删除、Git commit 或 Git push。Stage 61 未开始。

## 2. Stage 59G 阻塞回顾

Stage 59G 确认 `20260724-initial` 缺少现代 `RELEASE_REQUIRED_FILES.txt`、bootstrap 清单和部分现代验证工具，pnpm policy 也与现代基线不同。原 trusted `rollback.sh` 在 `atomic_switch` 前正确拒绝目标；Stage 59G 没有执行真实 rollback，final6-r3 保持健康。

Stage 59H 没有向 initial 补文件，也没有放宽现代 required-files policy，而是为精确登记的 legacy ID 建立独立信任路径。

## 3. 操作前真实状态

- `current`：`/opt/enterprise-knowledge-workbench/releases/stage59-local-20260728-final6-r3`
- backend：active/running，Result=success，ExecMainStatus=0
- process cwd：final6-r3 的 `backend`
- direct health、Nginx health、readiness、frontend：HTTP 200
- uploads：2 个文件、104 字节
- public table：20
- successful migration：26
- Prisma：26 migrations，`Database schema is up to date!`
- 已验证备份：`/var/backups/enterprise-knowledge-workbench/stage59-pre-release/20260728T023754Z`

## 4. Legacy release 只读审计

Ubuntu initial 真实审计结果：

- realpath 精确为 releases 根目录下的 `20260724-initial`
- 是真实目录，不是符号链接
- root mode/owner：`751 root:knowledge-workbench`
- 所有 37,423 个路径 owner/group 均为 `root:knowledge-workbench`
- backend、main、config-check、package/lock/workspace、Prisma schema/migrations、node_modules、frontend dist、部署脚本和配置均存在
- service user 可读取/进入后端运行路径，www-data 可读取前端入口
- `@nestjs/core` 和 `@prisma/client` 只读依赖解析通过
- 2,064 个 pnpm 符号链接全部解析在 initial 内部，外部链接为 0
- 非符号链接世界可写路径为 0
- deploy/scripts 和 node_modules 以外的异常可执行文件为 0
- initial 与 final6-r3 的 Prisma schema 相同
- 两边 migration 文件均为 27 个，排序后的 migration SHA 清单完全一致
- pnpm policy 与 final6-r3 不同，按 legacy 差异处理，不伪装成现代 policy

首次审计把符号链接固有的 `0777` link mode 计作 2,064 个世界可写项，输出 `REVIEW_REQUIRED`。精化检查排除符号链接后，真实非链接世界可写数量为 0；该过程保留为审计记录，不把首次结果改写为 PASS。

## 5. Allowlist 设计

`deploy/legacy/LEGACY_RELEASE_ALLOWLIST.txt` 只精确登记：

```text
20260724-initial
```

不支持通配符、前缀或目录匹配。目标 ID 必须安全、唯一登记，并且目标真实路径必须精确等于 `<releases-root>/<release-id>`。

## 6. Legacy required-files policy

`20260724-initial.required-files.txt` 独立列出 initial 实际运行所需的 frontend dist、backend dist 入口、package/lock/workspace、Prisma schema/migrations、node_modules、已有运维脚本、systemd 和 Nginx 配置，并记录关键目录 mode。

该清单不要求 initial 具备后来才新增的现代 artifact/bootstrap 工具，也不修改现代 `RELEASE_REQUIRED_FILES.txt`。现代 release 仍必须通过原 required-files 和 pnpm policy 完全匹配。

## 7. 固定 SHA-256 manifest

只读审计先生成候选范围，再在 Mac 下载并核对。固定 manifest：

- 文件：`deploy/legacy/20260724-initial.sha256`
- 条目：803
- manifest 自身 SHA-256：`655fd7ea444b8c785c2eb8339dbbdc4bed76d4c8ccf64ac0860b174902e22556`
- Ubuntu 候选复核：803/803 OK

覆盖 frontend 全部构建文件、backend dist、package/lock/workspace、Prisma schema/migrations，以及 initial 内实际存在的 deploy scripts、systemd 和 Nginx 文件。未纳入 node_modules 全量哈希、env、uploads、backups、logs、cache、数据库文件或 release 外路径。

## 8. 显式启用机制

Legacy 验证同时要求：

```bash
ALLOW_LEGACY_ROLLBACK=1 rollback.sh 20260724-initial
```

开关只临时作用于该次命令。未设置时，真实 Ubuntu verifier 退出 1 并报告 legacy rollback disabled；设置开关但 ID 不在 allowlist 也会拒绝。不存在自动降级：只要目标带现代 required-files 清单，就只能走现代严格分支。

## 9. 路径、符号链接、权限和所有者检查

专用 verifier 检查目标非符号链接、精确 releases 边界、required entries、固定 SHA、manifest 排序与条目数、秘密路径排除、owner/group、root/关键目录 mode、候选文件 mode、非链接世界可写项和所有内部符号链接目标。

Rollback 在切换前还以 `knowledge-workbench` 和 `www-data` 验证运行访问，并解析关键 Node 依赖。initial 和 final6-r3 均未 chmod 或 chown。

## 10. 现代 policy 未放宽

- `deploy/RELEASE_REQUIRED_FILES.txt` 未因 Stage 59H 修改。
- final6-r3 的 required-files 和 pnpm policy 与 trusted bootstrap 完全匹配。
- 自动化测试证明设置 legacy 开关也不能让不完整的现代 release 通过。
- final6-r3 重新激活时输出 `ROLLBACK_TARGET_POLICY=MODERN`，没有进入 legacy 分支。

## 11. 修改文件

- `deploy/legacy/LEGACY_RELEASE_ALLOWLIST.txt`
- `deploy/legacy/20260724-initial.policy`
- `deploy/legacy/20260724-initial.required-files.txt`
- `deploy/legacy/20260724-initial.sha256`
- `deploy/scripts/verify-native-legacy-release.sh`
- `deploy/scripts/rollback.sh`
- `deploy/scripts/verify-native-release-artifact.sh`
- `deploy/RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt`
- `deploy/tests/test-native-rollback-policy.sh`
- `docs/reports/stages/stage-50-59/STAGE_59H_LEGACY_RELEASE_TRUST_BASELINE_AND_CONTROLLED_ROLLBACK_REPORT.md`
- `docs/REPORT_INDEX.md`

没有修改 Stage 60F 搜索、文件身份、元数据或页面代码。

## 12. 自动化与负向测试

本地实际结果：

- 所有 deploy shell 脚本 `bash -n`：通过
- trusted bootstrap：14 个文件，无缺项
- Stage 59H policy tests：18 项全部通过
- `git diff --check`：通过

18 项覆盖固定生产基线、Ubuntu runuser 路径、默认关闭、非 allowlist、路径穿越、目标符号链接、required file 缺失、SHA 不一致、世界可写、内部符号链接逃逸、owner 不匹配、完整 legacy fixture、验证失败不切换 current、现代 release 通过、legacy 不能绕过不完整现代 release、显式 legacy 切换、激活失败报告和自动恢复。

## 13. Rollback 前门禁

retry1 的自包含门禁全部通过：archive SHA/path/secret/symlink、14 个 bootstrap 文件、脚本语法、metadata checker、固定 manifest、默认拒绝、initial legacy verifier、final6-r3 现代 policy、schema/migrations、服务/进程、四个端点、身份访问、uploads、数据库、Prisma status 和指定备份。

早期门禁保留两项命令问题：

1. `psql` 不接受 Prisma URL 的 `schema` 查询参数；命令停止，未执行 rollback。随后只在内存中移除 URL 查询参数供 psql 使用，Prisma 继续使用原配置，数据库检查通过。
2. 第一次 retry 依赖的证据文件没有包含 tee 启用前的 archive PASS 行，因此在数据库前停止。retry2 直接复核这些门禁后通过。

两项都不是数据库、artifact 或服务失败，没有修改 `current`。

## 14. final6-r3 到 initial 的真实结果

首次真实调用在 `atomic_switch` 前退出 1：legacy manifest 已通过，但 trusted rollback 的 PATH 未包含 Ubuntu `runuser` 所在的 `/usr/sbin`，报告 `runuser is required`。当时：

- `current` 仍为 final6-r3
- 自动恢复未触发，因为从未切换
- 四个端点正常
- uploads 2/104、table 20、migration 26、schema up to date

修复为受控默认 `/usr/sbin/runuser`，本地测试增至 18 项，并将完整 bootstrap 传到新的 retry1 目录；没有覆盖首次目录或失败日志。

retry1 真实结果：

- `ROLLBACK_TARGET_POLICY=LEGACY_EXPLICIT`
- attempt 1：service active，health/readiness pending
- attempt 2：service active，health/readiness pass
- activation verification PASS
- rollback 退出码 0
- `current` 切到 initial
- 自动恢复未触发

## 15. Initial 激活验收

Initial 状态下真实通过：

- ActiveState=active、SubState=running、Result=success、ExecMainStatus=0
- process cwd 指向 `20260724-initial/backend`
- direct health、Nginx health、readiness、frontend 均 HTTP 200
- legacy 固定 manifest 再次通过
- service/Nginx 身份访问通过
- uploads 2/104、table 20、successful migration 26
- 指定备份再次验证通过

Initial 自带 `node_modules/.bin/prisma` 及其目标 mode 为 640，直接执行返回 Permission denied。没有 chmod，也没有把该结果描述成数据库失败。使用 final6-r3 中已验证且可执行的 Prisma CLI，对 initial 的 schema/migrations 执行同一只读 status，输出 26 migrations 和 `Database schema is up to date!`，因此 initial 数据库兼容验收通过。

## 16. Initial 到 final6-r3 的真实结果

- `ROLLBACK_TARGET_POLICY=MODERN`
- attempt 1：service active，health/readiness pending
- attempt 2：service active，health/readiness pass
- activation verification PASS
- reactivation 退出码 0
- 自动恢复未触发
- `current` 回到 final6-r3

## 17. 最终 current、服务和进程

- current：`/opt/enterprise-knowledge-workbench/releases/stage59-local-20260728-final6-r3`
- ActiveState=active
- SubState=running
- Result=success
- ExecMainStatus=0
- process cwd：final6-r3/backend
- direct health、Nginx health、readiness、frontend：HTTP 200
- Nginx 配置检查：通过

## 18. 数据、uploads 和 migrations 前后对比

| 状态 | uploads | public table | successful migrations | Prisma status |
| --- | --- | --- | --- | --- |
| rollback 前 | 2 文件 / 104 字节 | 20 | 26 | up to date |
| initial 激活后 | 2 文件 / 104 字节 | 20 | 26 | up to date |
| final6-r3 重新激活后 | 2 文件 / 104 字节 | 20 | 26 | up to date |

前后完全一致，没有执行数据库或 uploads 写入。

## 19. 备份和 release 保留

- initial：保留，非符号链接，legacy manifest 最终复核通过
- final6-r3：保留，最终激活
- 指定发布前备份：保留并最终验证通过
- 首次 bootstrap、retry1 bootstrap 和失败日志：保留，未覆盖或删除

## 20. 关键命令与退出结果

| 命令/门禁 | 真实结果 |
| --- | --- |
| 初始只读审计 | 首次 REVIEW_REQUIRED；精化后退出 0、PASS |
| candidate SHA | 803/803 OK |
| 本地 policy tests | 18/18 PASS |
| deploy shell `bash -n` | 全部退出 0 |
| retry1 完整 preflight | PASS |
| 首次 rollback 调用 | 退出 1；runuser 路径问题；未切换 |
| final6-r3 -> initial retry1 | 退出 0，PASS |
| initial 自带 Prisma CLI | Permission denied；非数据库失败 |
| trusted final CLI 检查 initial schema | 退出 0，up to date |
| initial -> final6-r3 | 退出 0，PASS |
| 首次 final 权限断言 | 因错误预期 deploy/scripts=750 停止 |
| final continuation | 确认 trusted policy 为目录 755、脚本 750，PASS |
| 最终备份验证 | PASS |
| 最终 `git diff --check` | PASS |

首次 final 权限断言没有发现权限漂移。可信 normalizer 明确设置 `deploy/scripts` 目录 755、目录内脚本 750；实际为 `755 root:knowledge-workbench`。continuation 只修正验收断言，没有执行 chmod。

## 21. 自动恢复分支

两次成功激活均未触发自动恢复。首次 runuser 失败发生在 `atomic_switch` 前，也未触发恢复。临时 fixture 已真实覆盖激活失败时恢复原 release 并输出 `PREVIOUS_RELEASE_RECOVERY=PASS` 的分支。

## 22. 未执行事项

- 未修改 initial 或 final6-r3 内容
- 未修改数据库、uploads、真实 env、systemd 或 Nginx
- 未执行 migration down、reset、db push、seed 或破坏性 SQL
- 未手工切换 current
- 未发布 Stage 60F 到 Ubuntu
- 未构建新业务 artifact
- 未执行 Git commit 或 Git push
- 未开始 Stage 61

## 23. 已知风险

1. Initial 自带 Prisma shim 没有执行权限；这不影响应用运行，但 initial 状态的只读 migration status 需使用受信任的可执行 Prisma CLI。不得通过 chmod 修补 legacy release。
2. Legacy 信任基线只适用于精确 ID `20260724-initial` 和固定 803 文件哈希；任何内容、owner、mode 或路径变化都会拒绝。
3. Stage 60F 业务修复仍只在 Mac 源码中，当前 Ubuntu final6-r3 不包含 Stage 60F。
4. 下一次标准 release 必须把 Stage 59H 工具和 Stage 60F 业务改动一起纳入新的受审 artifact；不能覆盖现有 final6-r3。

## 24. 结论

**PASS**

Stage 59H 已完成 legacy policy 默认关闭、精确 allowlist、固定 SHA-256、路径/权限/身份门禁、现代 policy 隔离、真实 final6-r3 -> initial rollback、initial 健康与数据验收，以及 initial -> final6-r3 重新激活。最终 current、服务、数据、uploads、迁移、权限和备份均与操作前一致，两个 release 全部保留。

Stage 59G 的 legacy rollback 阻塞已由 Stage 59H 受控闭环解决。Stage 59 的标准发布与回滚路线可以关闭。

## 25. 下一阶段建议

下一阶段应单独构建并验证一个新的标准 release，包含已经通过的 Stage 60F 业务修复和 Stage 59H trusted deployment 工具，再按 artifact、备份、release 和健康门禁部署。该工作本阶段未开始；不能宣称当前 Ubuntu 已包含 Stage 60F。
