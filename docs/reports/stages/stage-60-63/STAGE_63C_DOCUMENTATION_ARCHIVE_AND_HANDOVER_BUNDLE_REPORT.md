# Stage 63C 全量报告归档与交接阅读包整理报告

日期：2026-08-03

## 1. 结论

结论：**PASS WITH LIMITATIONS**。

全部既有 Stage 报告已统一迁移到 `docs/reports/stages`，新管理员唯一入口已建立为 `docs/handover/START_HERE.md`，部署操作手册与历史证据完成边界分离。Markdown 相对链接、图片、索引、数量、重复项、孤立资源、secret 和 Git 变更范围均完成本地验证。

限制：Stage 63C 为未来 artifact 新增 `docs/handover` 和 `docs/REPORT_INDEX.md`，因此新 required-files 清单与 final10 release 内的旧清单不完全相同。现有 trusted rollback 会逐字比较两份清单；未来采用新策略的 release 若需要回滚到 final10，必须先独立评审跨策略兼容方案，不得绕过或放宽 trusted rollback 检查。本阶段没有创建新 release，也没有影响当前 final10。

## 2. 上一轮 BLOCKED 与本轮授权

上一轮审计发现 `deploy/RELEASE_REQUIRED_FILES.txt` 含 `dir:docs/deployment`，而该目录当时含 25 份 Stage 报告。构建脚本会递归复制 `dir:`，直接移动会改变 release 文档 inventory；原范围又禁止调整 required-files，因此按强制边界停止。

本轮明确授权最小调整文档打包策略，并允许在确有必要时修改 build/verifier 及定向测试。审计确认现有脚本已经通用支持任意 `dir:` 和 `file:`，所以没有修改 build、verifier、release 或 rollback 脚本，只修改 required-files 清单。

## 3. required-files 修改

修改前末尾：

```text
dir:docs/deployment
```

修改后末尾：

```text
dir:docs/deployment
dir:docs/handover
file:docs/REPORT_INDEX.md
```

- `docs/deployment` 进入 artifact：保存部署、发布、回滚、备份、监控和故障处理操作手册。
- `docs/handover` 进入 artifact：管理员拿到标准 artifact 后可以直接阅读入口、当前基线、检查表和正式上线待办。
- `docs/REPORT_INDEX.md` 进入 artifact：提供文档导航及 GitHub 历史证据入口。
- `docs/reports` 不进入 artifact：它是 GitHub 历史证据，不是运行或现场操作必需内容，避免把全部历史报告打包到服务器 release。

frontend dist、backend build/package、Prisma schema/migrations、部署脚本、systemd/tmpfiles/Nginx 模板和 env example 等原有条目均未删除或放宽。

## 4. 报告数量与迁移

整理开始时实际存在 86 份 `STAGE_*.md`，不是旧索引记载的 84，也不是任务文字预估的 87：旧索引漏记了 Stage 63A 和 63B。Stage 63C 报告创建后最终总数为 87。

| 项目 | 数量 |
| --- | ---: |
| 整理前既有 Stage 报告 | 86 |
| 使用 `git mv` 迁移 | 86 |
| 新增 Stage 63C 报告 | 1 |
| 整理后 Stage 报告 | 87 |
| 内容哈希重复报告 | 0 |
| 同名冲突报告 | 0 |

原 `docs/deployment` 中 25 份 Stage 报告全部迁移到对应区间；6 份真正的部署/运维手册和模板继续保留。完整逐文件映射见 [REPORT_PATH_MIGRATION_MAP.md](../../REPORT_PATH_MIGRATION_MAP.md)。

早已删除的 `STAGE_39A_PREP_FAVORITE_RECENT_USAGE_E2E_BASELINE_REPORT.md` 没有恢复或伪造替代文件；Stage 55 报告中对该历史删除事实的旧路径说明原样保留。

## 5. 最终目录树

```text
docs/
├── README.md
├── REPORT_INDEX.md
├── handover/
│   ├── START_HERE.md
│   ├── HANDOVER_READING_PACK.md
│   ├── CURRENT_SYSTEM_BASELINE.md
│   ├── ADMIN_FIRST_DAY_CHECKLIST.md
│   ├── FORMAL_PRODUCTION_GAPS.md
│   ├── PRODUCTION_HANDOVER_GUIDE.md
│   ├── PRODUCTION_HANDOVER_CHECKLIST.md
│   └── PRODUCTION_CREDENTIAL_INVENTORY_TEMPLATE.md
├── deployment/
│   ├── NATIVE_LINUX_DEPLOYMENT_GUIDE.md
│   ├── NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md
│   ├── BACKUP_AND_RECOVERY_GUIDE.md
│   ├── MONITORING_AND_INCIDENT_RESPONSE_GUIDE.md
│   ├── INTRANET_DEPLOYMENT_GUIDE.md
│   └── INCIDENT_RECORD_TEMPLATE.md
├── development/
├── backend/
├── frontend/
└── reports/
    ├── README.md
    ├── REPORT_PATH_MIGRATION_MAP.md
    └── stages/
        ├── stage-01-19/
        ├── stage-20-39/
        ├── stage-40-49/
        ├── stage-50-59/
        └── stage-60-63/
            └── assets/
```

## 6. 交接必读与阅读顺序

唯一入口是 [START_HERE.md](../../../handover/START_HERE.md)。阅读顺序为：交接入口、阅读包、当前基线、生产交接指南、管理员首日清单、Linux 部署、发布回滚、备份恢复、监控响应、正式生产待办。

交接目录包含 8 份文档：5 份 Stage 63C 新入口/摘要文档，以及从 deployment 使用 `git mv` 迁入的生产交接指南、交接清单和凭据清单模板。详细操作步骤继续只维护在功能手册中，阅读包不复制整篇命令流程。

## 7. 当前 final10 基线

- repository：`https://github.com/ziyuanhuangrex/workbench.git`
- Stage 63B 证据基线：`8de8aa471d8f39e3e1dbe0a734680259e0ff14c4`
- final10 源码：`997dfd7c0209c8fa11f8d09632f136b18176faeb`
- final10 tag：`stage63a-operation-log-ui-final`
- Stage 63 基础 tag：`stage63-handoff-final`
- 当前 Ubuntu release：`/opt/enterprise-knowledge-workbench/releases/stage63a-operation-log-ui-20260731T034352Z-final10-r1`
- PostgreSQL：20 public tables / 28 migrations
- 认证：development provider，仅限受控内网验收

当前状态的唯一摘要是 [CURRENT_SYSTEM_BASELINE.md](../../../handover/CURRENT_SYSTEM_BASELINE.md)。旧 final9 仍是历史 release，不再描述为当前运行版本。

## 8. 链接、图片、重复和 orphan 检查

- 全仓库 Markdown 本地相对链接：全部目标存在；Linux 大小写按实际路径验证。
- 图片：2 份，均迁移到 `stage-60-63/assets` 并由对应 Stage 63A/63B 报告引用。
- orphan assets：0。
- 内容哈希重复 Stage 报告：0。
- 同名 Stage 报告：0。
- `(1)`、`(2)` 上传副本：0。
- `file://` 链接：0。
- 旧 Stage 路径：除 Stage 55 对已删除 Stage 39A 的历史说明外为 0。
- 历史报告中的 Mac 工作目录和 scratch 路径是当时的非链接证据；为遵守“不改写历史路径/失败记录”要求予以保留，不作为当前操作入口。

所有 87 份最终 Stage 报告都由 `docs/REPORT_INDEX.md` 直接链接。移动仅修复文档引用和图片路径，没有改写历史结论、SHA、测试数字、release 路径或失败记录。

## 9. 临时 artifact 验证

使用本地 VITE-only production 配置构建 `stage63c-document-policy-validation` 临时 artifact；它只用于策略验证，不是 final11，也未上传服务器。

| 门禁 | 结果 |
| --- | --- |
| frontend build | PASS |
| backend build | PASS |
| Prisma migration inventory | 28 |
| artifact verifier | PASS |
| archive extended metadata scan | PASS |
| `docs/deployment` included | PASS |
| `docs/handover` included | PASS |
| `docs/REPORT_INDEX.md` included | PASS |
| `docs/reports` excluded | PASS |
| prohibited path / secret scope | PASS |
| path boundary | PASS |
| temporary artifact cleanup | PASS |

临时 artifact SHA-256 为 `99de2b5f4081ad27dd9ab19861069d523e860486398d7569602cbf6aeda3ea85`，大小 610,186 bytes。manifest 如实记录工作树为 dirty，因为验证对象就是尚未提交的 Stage 63C 变更；该 artifact 不具备生产发布资格，并已删除。

脚本验证：build、verifier、release、rollback 的 `bash -n` 全部通过；现有 rollback policy 定向测试 18/18 PASS。未修改这些脚本。

## 10. Git、tag 与发布边界

Stage 63C 开始基线：

- `HEAD` / `origin/main`：`8de8aa471d8f39e3e1dbe0a734680259e0ff14c4`
- ahead/behind：0/0
- 工作树：clean

Stage 63C consolidation commit 是引入本报告的 commit，可在发布后通过 `git log -1 --format=%H -- docs/reports/stages/stage-60-63/STAGE_63C_DOCUMENTATION_ARCHIVE_AND_HANDOVER_BUNDLE_REPORT.md` 解析；推送后 `origin/main` 必须与本地 `HEAD` 相同。提交 SHA 无法自包含在决定该 SHA 的同一文件中，最终精确 SHA、0/0 和 clean 状态记录在交付回复及远端 Git 历史。

历史 tag 门禁：

- `stage63-handoff-final` peeled target：`09af86b823c448d445e6a08c8d1427343e93cd9e`
- `stage63a-operation-log-ui-final` peeled target：`997dfd7c0209c8fa11f8d09632f136b18176faeb`

本阶段不创建、移动或重建 tag，不使用 force push。

## 11. 未执行事项与限制

- 未连接或修改 Ubuntu；未创建、上传或激活 final11。
- 未修改 `src`、backend 业务代码、Prisma schema/migration、API、数据库、uploads、cache、systemd、Nginx或认证配置。
- 未修改 release 激活、rollback、permission normalization 或 migration 策略。
- 唯一非 Markdown 策略变更是 `deploy/RELEASE_REQUIRED_FILES.txt` 新增两个文档条目。
- 未开始知识库集成。
- 未来跨新旧 required-files 策略回滚必须独立评审，这是本结论保留 `PASS WITH LIMITATIONS` 的原因。
