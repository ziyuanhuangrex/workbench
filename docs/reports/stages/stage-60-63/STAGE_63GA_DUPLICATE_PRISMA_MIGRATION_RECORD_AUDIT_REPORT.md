# Stage 63G-A `_prisma_migrations` 同名双记录只读审计报告

日期：2026-08-04

## 1. 结论

结论：**PASS WITH LIMITATIONS**。

Stage 63G-A 的只读审计完成。目标 migration 的两条记录是一条 `ROLLED_BACK` 和一条 `SUCCESS`，不是两条成功记录，也没有未解决失败记录。该结果符合 Prisma 在首次失败/回滚后重试成功的历史形态，但当前 reconciliation 脚本的 `row count=1` 门禁仍需在独立修复阶段调整；本报告不修改脚本、不恢复 Stage 63G 发布。

## 2. 权限与范围

- SSH 使用 `~/.ssh/workbench_vm_ed25519`、`IdentitiesOnly=yes`、`BatchMode=yes`，连接通过。
- 仅临时开放 `sudo -n -u postgres psql` 只读权限；完整 `sudo -n true` 保持不可用。
- 所有审计 SQL 均在 `BEGIN TRANSACTION READ ONLY`、`statement_timeout=30s`、`lock_timeout=3s` 与 `ROLLBACK` 之间执行。
- 未读取或输出 `backend.env`、`DATABASE_URL`、密码、SSH 私钥或 migration 日志正文。
- 审计完成后删除 `/etc/sudoers.d/90-workbench-stage63ga-audit`；`stage63ga_sudoers_removed=PASS`，`stage63ga_postgres_sudo_revoked=PASS`。

## 3. 数据库识别

PostgreSQL 管理连接只列出一个可连接数据库包含 `public."_prisma_migrations"`：

`manufacturing_knowledge_workbench`

未发现第二个包含目标表的数据库。

## 4. 目标双记录

目标 migration：`20260717081723_pnpm_prisma_migrate_status`

| id | checksum | started_at | finished_at | rolled_back_at | applied_steps_count | logs | 状态 |
| --- | --- | --- | --- | --- | ---: | ---: | --- |
| `3f41b5fa-26d9-4b85-ad85-73ba2b1f1beb` | `e063031d8cf9fe257fa86ae89512c60aeafe869310e3f935709ab1189395ca06` | `2026-07-24T15:32:29.094144+08` | NULL | `2026-07-24T15:38:34.873819+08` | 0 | 非空，1254 bytes | ROLLED_BACK |
| `6e5b527d-4049-4ad0-aefb-65ca2acb7038` | `e063031d8cf9fe257fa86ae89512c60aeafe869310e3f935709ab1189395ca06` | `2026-07-24T15:38:40.594832+08` | `2026-07-24T15:38:40.594832+08` | NULL | 0 | 非空，0 bytes | SUCCESS |

状态按审计规则分类：第一条为 `ROLLED_BACK`，第二条为唯一 `SUCCESS`。没有 `FAILED_UNRESOLVED` 或 `INVALID` 记录。

## 5. 全量 migration 统计

- `_prisma_migrations` 总行数：29
- 成功记录行数：28
- 成功记录 distinct `migration_name`：28
- rolled-back 行数：1
- failed-unresolved 行数：0
- invalid 行数：0
- 重复名称：仅 `20260717081723_pnpm_prisma_migrate_status`，总数 2，success 1，rolled-back 1，failed-unresolved 0
- 其余 migration 名称均唯一

因此，成功 migration 数 28 等于 28 个不同名称，并非由重复成功行伪造的 28。

## 6. 执行顺序

目标 migration 首次记录在 15:32:29.094144 开始，15:38:34.873819 回滚；第二次记录在 15:38:40.594832 开始并立即成功。其后：

- `20260717170000_add_upload_session`：15:38:46.705737 开始
- `20260717180000_harden_upload_session_idempotency`：15:38:46.722164 开始
- `20260717190000_add_file_access_log`：15:38:46.727987 开始
- `20260717195000_align_schema_defaults_and_indexes`：15:38:46.739377 开始

这证明目标 migration 的实际历史顺序为“首次回滚、随后重试成功、再继续后续 migration”；`195000` 在目标成功记录之后执行。未输出日志正文。

## 7. Release 目录集合对比

final10 的 28 个 migration 目录与数据库成功集合一致；没有 release-only 或 database-only 的成功 migration 名称。final10 目录中还包含非 migration 的 `migration_lock.toml`。

本地 final11 制品/源码包含 29 个 migration 目录，唯一新增目录为：

`20260803090000_add_product_ips_and_metadata`

数据库当前尚未应用该第 29 个 migration。数据库中的重复目标记录不对应 release 中的重复目录，属于 Prisma 历史记录重试痕迹。

## 8. Prisma 元数据约束

`_prisma_migrations` 约束与索引只包含：

- primary key：`_prisma_migrations_pkey`，字段 `id`
- unique index：`_prisma_migrations_pkey`，字段 `id`

没有 `migration_name` 唯一约束或唯一索引，因此同名历史记录在数据库层面是允许的。未修改任何约束。

## 9. 历史证据

现有 Stage 63G-R 报告记录了目标 migration 首次执行因目录顺序与 `upload_sessions` 依赖不一致而失败，并记录了后续正常 migration 顺序。Git 历史和现有部署测试中没有发现手工插入、数据库 restore 或 `migrate resolve --rolled-back` 的直接证据；本报告不对未记录的操作作推断。数据库时间序列本身支持“首次失败/回滚后重试成功”的解释。

## 10. 决策矩阵

结果归类为 **A：一条 ROLLED_BACK + 一条 SUCCESS**。

后续独立 reconciliation 修复可以调整 row-count 逻辑，但必须：

1. 选择 `finished_at IS NOT NULL AND rolled_back_at IS NULL` 的唯一 SUCCESS 行；
2. 验证同名其他行全部为 `ROLLED_BACK`；
3. 继续校验旧/新 checksum、后续 migration、完整 migration 集合和无未解决失败；
4. 不删除、合并或重写任何历史行。

本阶段未修改 reconciliation 脚本，未执行 checksum apply 或 migration deploy。

## 11. 服务与数据安全复核

- current：`/opt/enterprise-knowledge-workbench/releases/stage63a-operation-log-ui-20260731T034352Z-final10-r1`
- backend、PostgreSQL、Nginx：active
- direct health：200
- readiness：200
- frontend：200
- 产品：5
- knowledge packages：8
- file assets：20
- package files：19
- migration rows：29

未切换 current、未重启服务、未修改数据库、未修改 uploads。由于审计权限已撤销，未再次读取受限 uploads 目录；审计前后没有执行任何会改变该目录的操作。

## 12. 未执行事项

Stage 63G 的 checksum reconciliation、28→29 migration、final11 激活、产品验收、回滚、浏览器 asset 验证和知识库集成都未执行。Stage 63G 仍保持 BLOCKED，等待独立审计后的脚本修复与重新批准。
