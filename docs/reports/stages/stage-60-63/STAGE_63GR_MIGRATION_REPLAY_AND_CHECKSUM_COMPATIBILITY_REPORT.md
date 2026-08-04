# Stage 63G-R 历史 migration 可重放修复与 checksum 兼容报告

日期：2026-08-04

## 1. 结论

结论：**PASS**。

本阶段只修复了一个已明确授权的历史 migration 重放问题，并新增受控 checksum reconciliation 脚本。Stage 63D/E/F 功能 diff 仍未提交、未暂存、未发布；Ubuntu、final10 和本地业务数据库均未修改。

## 2. 前置状态与范围

- `HEAD=c1dfe6a2a199fd63dfefa3e63c48f9a48969362c`，`origin/main` 与 HEAD 一致，ahead/behind 为 0/0。
- 当前 branch 为 `main`。
- Stage 63D/E/F 的源码、测试、报告和截图是既有批准未提交 diff；本阶段未暂存这些文件。
- 本阶段新增范围仅为故障 migration 修复、checksum 脚本、脚本契约测试、required-files 最小更新、本报告和索引行。
- `git diff --check` 通过。

## 3. 根因与 migration 顺序

`upload_sessions` 首次由 `20260717170000_add_upload_session` 创建。故障 migration `20260717081723_pnpm_prisma_migrate_status` 按目录名排在该建表 migration 之前，却执行了：

```sql
ALTER TABLE "upload_sessions" ALTER COLUMN "id" DROP DEFAULT;
```

在空库中因此产生 `P3018 / PostgreSQL 42P01`。该 migration 还包含用户角色索引重命名；`20260717195000_align_schema_defaults_and_indexes` 随后包含同一组默认值和索引对齐操作。当前正常本地数据库的实际记录显示 195000 先于 081723 应用，解释了旧数据库为何可用。

不能只新增第 30 个 migration，因为 canonical 0→29 replay 会在到达第 30 个之前失败；不能删除故障 migration，因为会破坏既有 migration 身份和历史记录。

## 4. 修复内容

修改文件：

`backend/prisma/migrations/20260717081723_pnpm_prisma_migrate_status/migration.sql`

- 保留目录名、migration 身份和顺序。
- `upload_sessions` 默认值调整改为 `to_regclass('public.upload_sessions') IS NOT NULL` 条件执行。
- 移除该 migration 中与后续 195000 重复的索引重命名 SQL，并保留审计注释；最终索引对齐仍由 195000 完成。
- 未修改其他历史 migration，未改变业务表数据或最终 schema。

SHA-256：

- 修复前：`e063031d8cf9fe257fa86ae89512c60aeafe869310e3f935709ab1189395ca06`
- 修复后：`8fa67d7ed945a9208298bd5b90d4dd945f22d1d29a72961f089074a1a58da76d`

## 5. Checksum reconciliation

新增 `deploy/scripts/reconcile-stage63gr-migration-checksum.sh`，并加入 `deploy/RELEASE_REQUIRED_FILES.txt`。脚本：

- 默认 dry-run，只有 `--apply` 才写入；
- 校验目标 migration 恰好一行、已完成且未回滚、旧 checksum 精确匹配、修复文件新 checksum 精确匹配、后续 195000 已成功；严格接受两种基线：旧 Ubuntu 的 28 migrations（第 29 个不存在）或完整数据库的 29 migrations（第 29 个已成功）；
- 事务中只更新目标行的 `checksum` 字段；
- 更新后再次读取校验；
- 新 checksum 已存在时报告 `ALREADY_RECONCILED`，不重复写入；
- 不输出完整 `DATABASE_URL` 或凭据。

## 6. 临时数据库验证

所有数据库均为随机命名临时库，使用 trap 清理，未触碰当前本地业务数据库。

- 全新安装：真实 `prisma migrate deploy` 0→29 成功；29/29 migrations，20 张 public table，`upload_sessions` 存在，最终索引和字段对齐通过。
- 升级路径：28→29 成功；既有产品 ID、code、category 保持不变，`ipsId=iaas`、`owner=NULL`、`tags=[]` 回填正确。
- Ubuntu 基线模拟：旧 checksum + 28 migrations 先 dry-run/apply，再仅部署 Stage 63E migration，最终 29 migrations 且 Prisma status up to date。
- checksum 副本：从当前本地数据库 custom dump/restore；旧 checksum dry-run 通过，`--apply` 只更新目标 checksum，重复 `--apply` 幂等通过，产品总数和有效产品数不变。
- PostgreSQL 拒绝矩阵：未知 checksum、未完成、已回滚、目标行缺失、目标行重复和 migration 文件 SHA 不匹配均被非零拒绝；输出未包含 PostgreSQL URL。
- 清理后临时数据库残留数量：`0`。

## 7. 自动化与完整门禁

- reconciliation 脚本契约测试、PostgreSQL 临时副本矩阵和 28→29 基线测试：PASS；`bash -n` PASS。当前环境未安装 shellcheck，未声称 shellcheck 已通过。
- 前端完整测试：183/183；production build PASS。
- 前端 `package.json` 没有独立 typecheck/lint 脚本；未伪造这两项结果，Stage 63G-R 也未修改前端源码。
- 后端 unit：448/448；完整 E2E：94/94；Product E2E：5/5。
- backend build、typecheck、lint PASS。
- Prisma validate、generate、当前业务库 migrate status：29 migrations、up to date。
- `git diff --check` PASS。

## 8. Git 与未执行事项

本阶段报告生成前未执行 commit、tag 或 push；当前需要在人工复核 staged 清单后创建独立修复提交。Stage 63D/E/F diff 未丢失，仍完整保留在工作树，未进入本阶段暂存范围。

未连接或修改 Ubuntu，未修改 final10，未构建或部署 final11，未切换 current，未重启 systemd/Nginx，未执行 migration down/reset/db push/seed，未开始知识库集成。

## 9. 风险与恢复

修复 migration 改变了历史文件 checksum，因此既有已应用旧文件的数据库必须通过受控脚本 reconciliation；脚本只允许目标 migration checksum 变更。若 checksum、完成状态、后续 migration 或 migration 数量不满足门禁，脚本拒绝执行。原始旧 checksum 已记录于本报告，便于审计和回滚评估。

原 Stage 63G 可在本阶段独立修复提交推送并完成审查后恢复；本报告不自动恢复 Stage 63G。
