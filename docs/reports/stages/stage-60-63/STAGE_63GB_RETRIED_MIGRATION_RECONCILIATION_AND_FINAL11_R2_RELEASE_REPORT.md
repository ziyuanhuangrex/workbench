# Stage 63G-B Prisma 重试记录兼容修复与 final11-r2 发布报告

日期：2026-08-04

## 1. 结论

结论：**BLOCKED**。

Prisma 重试记录兼容修复、临时 PostgreSQL 矩阵、artifact 验证、Ubuntu checksum reconciliation 和 28→29 migration 均完成；final11-r2 激活在 release 切换前被服务器 frontend 配置 SHA 门禁拒绝，因此没有切换 current、重启服务、产品验收或回滚验收。

## 2. 提交、tag 与制品

- Stage 63G-R：`bf32fc56909000ff28e8a00b846ea883f297b07a`
- Stage 63D/E/F：`14828f3dcbca1940ac101ca02a94290bb33ec73d`
- Stage 63G-A evidence：`b2434277e3b9256f2f3e25be8e5ef5809455cf0c`
- Stage 63G-B reconciliation 修复：`a32fa86e1bb9560f408e2d8ac28c266b933964b7`
- `stage63g-final11-r2` tag object：`8f4ab1eb3d04aab1b719eac7d25ff24fcb4fa878`
- `stage63g-final11-r2` peeled target：`a32fa86e1bb9560f408e2d8ac28c266b933964b7`
- 历史 `stage63def-product-maintenance-final` 未移动，仍固定于 `14828f3dcbca1940ac101ca02a94290bb33ec73d`
- final11-r1 未部署，因其包含旧 reconciliation 脚本
- final11-r2 artifact：`.release-artifacts/stage63def-product-maintenance-20260804T072732Z-final11-r2/`
- final11-r2 artifact SHA-256：`da9ddf37150d7cd375300021ecdbcf63006f6656fe5ed6cf25ccf8d5ce183b63`
- manifest source commit：`a32fa86e1bb9560f408e2d8ac28c266b933964b7`
- manifest migration count：29，working tree clean

## 3. Reconciliation 修复

脚本现在要求目标 migration：

- SUCCESS 恰好 1 条；
- SUCCESS 为 `finished_at IS NOT NULL AND rolled_back_at IS NULL`；
- FAILED_UNRESOLVED 和 INVALID 为 0；
- 其他同名记录全部为 ROLLED_BACK；
- `--apply` 只按唯一 SUCCESS 行 `id`、migration name、旧 checksum 和状态条件更新；
- 更新后验证回滚行 fingerprint、总行数和唯一 SUCCESS 新 checksum；
- 成功 migration 集合严格匹配 28/29 允许集合。

真实临时 PostgreSQL 矩阵通过：回滚+成功、双成功拒绝、未解决失败拒绝、无成功拒绝、未知 checksum 拒绝、文件 SHA 不匹配拒绝、28→29、29 幂等。临时数据库残留为 0。

## 4. Ubuntu migration 结果

Ubuntu final10 preflight：

- current：`/opt/enterprise-knowledge-workbench/releases/stage63a-operation-log-ui-20260731T034352Z-final10-r1`
- services：backend、PostgreSQL、Nginx active
- health/readiness/frontend：200/200/200
- migration rows：29
- successful migrations：28
- 目标记录：1 SUCCESS + 1 ROLLED_BACK
- 产品总数：5

新备份：

`/var/backups/enterprise-knowledge-workbench/stage63gb-pre-release/20260804T073122Z`

PostgreSQL dump 和 uploads archive 均可读。

服务器端 final11-r2 artifact SHA、manifest、source commit、29 migrations 和 artifact 边界验证通过。

Reconciliation dry-run、apply、二次 apply 的 `ALREADY_RECONCILED` 均通过。随后仅应用：

`20260803090000_add_product_ips_and_metadata`

结果：成功 migration 名称 28→29，metadata 总行数 29→30，Prisma schema up to date。

## 5. 激活阻塞

可信 release 脚本在创建目标 release、切换 current 或重启服务之前拒绝：

`server frontend.env does not match the Vite configuration used to build the artifact`

因此没有绕过配置一致性检查，没有修改 server frontend.env，没有跳过 release verifier，也没有重建未知配置制品。

## 6. 安全收尾

- current 保持 final10；
- final10 在 29 migrations 数据库上 health/readiness/frontend 为 200；
- 未执行产品创建、自动选中、一级属性、必填反馈、权限审计、软删除或回滚验收；
- 临时 sudoers `/etc/sudoers.d/90-workbench-stage63gb-temporary` 已删除；
- `stage63gb_sudoers_removed=PASS`；
- `stage63gb_sudo_revoked=PASS`；
- 未读取或保存密码、私钥或敏感 env；
- 未开始知识库集成。

## 7. 测试门禁

- reconciliation contract：PASS
- reconciliation PostgreSQL matrix：PASS
- frontend：183/183
- frontend production build：PASS
- backend unit：448/448
- backend E2E：94/94
- backend build、typecheck、lint：PASS
- Prisma validate、generate、status：PASS
- `git diff --check`：PASS

## 8. 后续限制

在获得与服务器 frontend.env 完全一致且经过审查的构建配置后，才可重新评估 final11-r2 激活。不得修改 tag、绕过 SHA 门禁或直接修改数据库。Stage 63G 保持 BLOCKED。
