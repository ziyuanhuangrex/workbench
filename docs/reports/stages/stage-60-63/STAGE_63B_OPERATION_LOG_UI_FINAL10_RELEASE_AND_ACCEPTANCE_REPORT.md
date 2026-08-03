# Stage 63B 操作日志 UI 补丁 final10 发布与验收报告

日期：2026-07-31

## 1. 结论

结论：**PASS**。

Stage 63A 已形成独立 clean commit 和 annotated tag，正常推送到 `origin/main`；final10 artifact 由该 clean commit 构建并在本地、传输后和 Ubuntu 上通过 SHA-256 与受信任 artifact 验证。Ubuntu 已在不执行 migration apply 的前提下创建独立 final10-r1，真实操作日志 UI、筛选、导出、详情、静态资源、健康和最小业务回归通过；final10 -> final9 -> final10 回滚闭环完成，最终 current 和 backend process cwd 均为 final10-r1。

未覆盖或修改 final9-r1；final7-r1、final8-r1、final9-r1、历史备份和 Stage 63B 新备份均保留。未执行 force push、migration apply/down、seed、migrate dev、reset 或 db push；未修改 systemd、Nginx、LibreOffice、认证或数据库配置。

## 2. Git 可追溯性

Stage 63A 源码提交：

- commit：`997dfd7c0209c8fa11f8d09632f136b18176faeb`
- message：`fix(ui): polish operation audit toolbar and result spacing`
- annotated tag：`stage63a-operation-log-ui-final`
- tag object：`7c2b42339f80f67682f5d39bd6f2f03b762e343e`
- peeled target：`997dfd7c0209c8fa11f8d09632f136b18176faeb`
- `origin/main`：`997dfd7c0209c8fa11f8d09632f136b18176faeb`
- local main 相对 origin/main：ahead 0 / behind 0

受保护的 Stage 63 tag 未移动：

- tag：`stage63-handoff-final`
- tag object：`ae6e2f674fd514b43f38eedae148a1eeb4412289`
- peeled target：`09af86b823c448d445e6a08c8d1427343e93cd9e`

提交前只暂存 Stage 63A 批准范围内的五个文件：操作日志组件、样式、定向测试、Stage 63A 报告和本地验收截图。secret 扫描未发现 `.env` 正文、密码、token、`DATABASE_URL`、私钥、uploads、cache、backup、数据库文件或本机构建缓存。推送使用普通 `git push`，没有重写历史或 force push。

## 3. 本地测试与构建

| 门禁 | 结果 |
| --- | --- |
| 操作日志定向测试 | PASS，8/8 |
| 前端完整测试 | PASS，167/167 |
| frontend production build | PASS |
| 独立 lint script | 项目未定义；使用现有测试、build 和 diff check |
| `git diff --check` | PASS |
| commit 后工作树 | clean |

Stage 63A commit 统计为 5 files changed、150 insertions、19 deletions。没有 `backend/`、Prisma schema、migration、API 或其他业务页面变化。

## 4. Artifact 与传输验证

- release ID：`stage63a-operation-log-ui-20260731T034352Z-final10-r1`
- artifact：`enterprise-knowledge-workbench-stage63a-operation-log-ui-20260731T034352Z-final10-r1.tar.gz`
- size：697,744 bytes
- 本地/远端 SHA-256：`c7f859f82370bacd69917bb3be560946136cf2086de4b7397a71e7802f4fb005`
- trusted bootstrap SHA-256：`13a4b52354bc02568c2242b1311bbf22e29a68dd41154c3fc9af0dd67143a752`
- manifest source commit：`997dfd7c0209c8fa11f8d09632f136b18176faeb`
- manifest working tree：clean
- manifest frontend config SHA：`933e116a86552ae9060d90a6e1050da1ddc5afb6535cf490a0f3e4b412111e16`
- manifest Prisma migration count：28

本地 verifier、远端 SHA 校验、manifest traceability、bootstrap path boundary、bootstrap secret scope、extended metadata scan 和 Ubuntu trusted artifact verifier 全部 PASS。artifact 不包含 `.git`、env、uploads、cache、backup、数据库、node_modules 或密钥。

## 5. Ubuntu 预检与备份

发布前只读预检确认：

- current/cwd：`/opt/enterprise-knowledge-workbench/releases/stage63-handoff-20260730T083727Z-final9-r1`；
- final10 候选目录不存在；
- backend、PostgreSQL、Nginx active；
- direct health、readiness、Nginx health、frontend 均为 HTTP 200；
- Nginx configuration PASS；
- migration status：UP_TO_DATE_28；
- LibreOffice orphan process：0；
- final7/final8/final9 和 Stage 59I/62B/63 历史备份保留并通过验证。

Stage 63B 发布前备份：

`/var/backups/enterprise-knowledge-workbench/stage63b-pre-release/20260731T035425Z`

备份包含并验证 PostgreSQL custom-format dump、uploads archive、final9 inventory 与关键 SHA、backend/frontend env 权限保持型备份、systemd/Nginx/tmpfiles/LibreOffice 状态、cache inventory，以及 commit/tag/artifact/release 映射。备份期间 current 未变化、final10 未创建、服务未重启；数据库操作仅为 `pg_dump`。

## 6. final10 发布

Ubuntu 路径：

- final9：`/opt/enterprise-knowledge-workbench/releases/stage63-handoff-20260730T083727Z-final9-r1`
- final10：`/opt/enterprise-knowledge-workbench/releases/stage63a-operation-log-ui-20260731T034352Z-final10-r1`

仓库既有 `release.sh` 固定执行 `prisma migrate deploy`，不符合本次 UI-only、禁止 migration apply 的边界。Stage 63B 使用一个可审计派生脚本：与 trusted `release.sh` 的唯一 diff 是将 `prisma migrate deploy` 替换为只读 `prisma migrate status`，并强制匹配 `28 migrations found` 和 `Database schema is up to date`。派生脚本不包含 migrate deploy/dev/reset、db push、seed 或 migration down；required-files、pnpm policy、artifact verifier、permission normalization、原子切换、activation wait 和自动恢复逻辑保持受信任实现。

发布执行并通过：

1. Stage 63B 备份再次验证；
2. artifact 再次验证；
3. production dependencies frozen-lockfile install；
4. Prisma client generate；
5. config-check；
6. 只读 migration status：UP_TO_DATE_28；
7. permission normalization 和 identity access check；
8. current 原子切换与 backend restart；
9. activation attempt 2 health/readiness PASS；
10. Nginx、四个 HTTP 端点、持久数据和 static assets 验证。

发布后 current/cwd 均为 final10，automatic recovery 未触发。发布步骤本身没有写业务数据库、uploads 或 Office cache。

## 7. 静态资源与 UI 验收

final10 hashed assets：

- JS：`index-B2OcDeNA.js`
- CSS：`index-BsB7nw0Y.css`

Ubuntu `dist/index.html` 与 Nginx 首页均引用上述 assets，两个 asset 请求均为 HTTP 200；首页没有 unsafe long-lived cache policy。CSS bundle 包含 `operationAuditToolbar`、`operationAuditOutlineButton`、`operationAuditResults` 和 `margin-top:22px`，JS bundle 包含“全部操作”“全部资源”“导出当前结果”“查看详情”。

真实浏览器实测：

| 项目 | 结果 |
| --- | --- |
| 导出按钮视觉 | 白底、蓝字、蓝边、8px 圆角；非原生灰色按钮 |
| 控件高度 | 两个 select 和按钮均为 40px |
| 桌面对齐 | select 靠左，导出按钮靠右，垂直居中 |
| 工具栏与首条日志间距 | 22px |
| 1440px | 无横向溢出，按钮完整 |
| 1024px | 无横向溢出，三个控件单行 |
| 640px | 工具栏自然换行，按钮不换行，间距仍为 22px |
| 操作筛选 | PASS |
| 资源筛选 | PASS |
| 组合筛选 | PASS |
| 导出当前结果 | PASS；生成“导出操作日志 10 条”成功审计记录，筛选为 `resourceType=package-file` |
| 查看详情 | PASS；详情弹窗正常打开和关闭 |
| 知识检索 | PASS；`STAGE63` 命中唯一 Stage 63 包 |
| Console | 0 error / warning |

![Stage 63B final10 操作日志桌面验收截图](./assets/stage63b-operation-log-final10-desktop.jpg)

## 8. 最小业务回归

final9 与 final10 的整个 backend build、backend package、pnpm lockfile、Prisma schema 和全部 migrations 逐字节一致。Stage 63 已完成的新上传、同名替换、CREATE_NEW、绑定、软删除和权限回归因此没有因本次前端补丁发生实现变化；为保持 Stage 63B UI-only 数据基线，本阶段没有再创建永久上传资产。

final10 实际回归结果：

- 知识包列表、详情、搜索：HTTP 200；
- DOCX current/historical、XLSX、PPTX、PDF、PNG preview：HTTP 200，类型与 SHA 正确；
- DOCX、XLSX、PPTX、PDF、PNG 原文件 download：HTTP 200，类型与 SHA 正确；
- Office cache hit：inventory size/mtime 不变；
- file access log：135 -> 146，恰好增加 11 条预览/下载访问记录；
- unexpected HTTP 500：0；
- LibreOffice orphan process：0；
- backend PID、current 和 release switch 在该回归步骤中未变化。

应用内浏览器安全策略阻止点击会打开文件预览窗口的按钮，因此没有绕过该策略。浏览器已确认三个 Stage 63 文件及其预览/下载入口可见；真实文件内容由上述 Ubuntu API、SHA 和 content-disposition 验证覆盖。

## 9. 数据、uploads 与 cache

核心基线在预检、备份、发布、业务回归、回滚和最终重新激活后保持一致：

| 指标 | 最终值 |
| --- | --- |
| 数据库核心指标 | `20|28|9|24|29|18` |
| uploads | 20 files / 295,877 bytes |
| uploads inventory SHA | `7a1846ac838ad049df80bcaec80ee929562c97140cc729cd959f7bc6e84b2287` |
| Office cache | 8 PDFs / 164,895 bytes |
| cache inventory SHA | `001bc961dbf402484ffdd42052785c35db79e4ee67a036d1150a332d750464dc` |

Stage 63B 的预期验收写入包括：操作日志 CSV 导出的成功 audit record、知识包展开产生的最近使用更新时间，以及 preview/download access logs。它们不改变上述核心表计数、uploads 或 cache inventory。没有 schema 变化、migration apply/down 或破坏性数据库写入。

## 10. 回滚与重新激活

第一次切换：final10 -> final9：

- rollback logic、required-files policy、pnpm policy identity：PASS；
- activation attempt 2：PASS；
- final9 JS：`index-BHjkoWGK.js`；
- final9 CSS：`index-4amuS010.css`；
- 旧操作日志 UI 恢复：PASS，符合预期；
- 数据库、uploads、cache：不变；
- final10/final8/final7：保留；
- migration down：NO。

首次 final9 -> final10 重新激活时，release 激活和健康检查已成功，但验收 wrapper 将正确 XLSX UUID `c11233ae-1bda-41dc-b98e-ef6710e34ff5` 误写为多一个尾字符的 `...34ff5d`，Nest UUID 参数校验返回 HTTP 400。该错误不属于应用或 release 回归。wrapper 按设计自动恢复 final9，恢复健康检查 PASS，数据库状态未改变。

修正验收 wrapper 常量后再次执行 final9 -> final10：

- activation attempt 2：PASS；
- final10 static UI：PASS；
- systemd hardening：PASS；
- migration status：UP_TO_DATE_28；
- DOCX/XLSX/PPTX preview：200；
- DOCX/XLSX/PPTX download：200；
- Office cache reuse：PASS；
- access log：147 -> 153；
- uploads/cache：不变；
- automatic recovery：NO。

最终状态：

- current：`/opt/enterprise-knowledge-workbench/releases/stage63a-operation-log-ui-20260731T034352Z-final10-r1`
- process cwd：`/opt/enterprise-knowledge-workbench/releases/stage63a-operation-log-ui-20260731T034352Z-final10-r1/backend`
- final9-r1：preserved
- final8-r1：preserved
- final7-r1：preserved
- Stage 63B backup：preserved and verified

## 11. 边界与未执行事项

- 未修改后端、API、Prisma schema、migration 或数据库配置；
- 未修改认证、systemd、Nginx 或 LibreOffice 配置；
- 未覆盖、修改或删除 final9-r1；
- 未删除历史 release 或历史备份；
- 未清空 uploads 或 Office cache；
- 未执行 migration apply/down、migrate dev、reset、db push 或 seed；
- 未使用 force push，未移动或重建 `stage63-handoff-final`；
- 未开始知识库集成或其他新功能。

本报告和 Stage 63B 截图是发布后的本地交接证据，不移动 `stage63a-operation-log-ui-final`；该 tag 继续固定指向构建 final10 artifact 的 clean source commit。
