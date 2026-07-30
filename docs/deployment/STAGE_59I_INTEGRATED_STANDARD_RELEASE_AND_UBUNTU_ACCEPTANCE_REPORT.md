# Stage 59I：最新功能集成标准发布、Ubuntu 部署与回滚验收报告

## 结论

**PASS**

`stage59-local-20260729-final7-r1` 已通过标准发布、Ubuntu 真实功能验收、受控 rollback、final6-r3 在 28 migration schema 上的兼容性验证，以及 final7-r1 重新激活和最终状态复核。

最终状态：

- `current`：`/opt/enterprise-knowledge-workbench/releases/stage59-local-20260729-final7-r1`。
- backend：active/running，Result=success，ExecMainStatus=0。
- direct health、Nginx health、readiness、frontend：均为 HTTP 200。
- public table：20。
- 成功 migration：28。
- uploads：7 个文件 / 417 字节。
- Stage 59I 新备份、final6-r3、20260724-initial 和 Stage 59H 历史备份均保留。
- 没有执行 migration down、reset、db push、seed 或破坏性 SQL。
- 没有 Git commit/push。

## 目标与范围

本阶段将 Stage 60F、61A、61B、61C 集成到 Ubuntu 标准 release，并验证：

- 当前 FileVersion 的实际文件身份与 PackageFile 检索元数据保持职责分离。
- 上传后显式加入知识包、暂不加入和已有文件关联流程。
- FileAsset 安全软删除、关联保护、同名冲突、替换版本和显式忽略并继续上传。
- additive migration 后的部署，以及代码 rollback 不回滚数据库的兼容性。
- 最终重新激活最新 release。

未开始 Stage 62 或 Office 文件预览。

## 本地源码与自动化闭环

- Source commit：`7c271e11646d`。
- Working tree：dirty；artifact manifest 如实记录 dirty，没有伪造 clean 状态。
- 前端定向回归：51/51，退出码 0。
- 后端定向回归：5 suites / 66 tests，退出码 0。
- 前端完整测试：160/160，退出码 0。
- 后端完整 unit：46 suites / 415 tests，退出码 0。
- 后端完整 E2E：23 suites / 92 tests，退出码 0。
- 前端 production build：退出码 0。
- backend typecheck、build、lint：退出码均为 0。
- 15 个 deploy shell 脚本 `bash -n`：全部通过。
- Stage 59H rollback policy：18/18。
- `git diff --check`：退出码 0。

## Migration

本次从 26 个成功 migration 前进到 28 个：

- `20260728160000_add_package_file_search_tags`：为 PackageFile 添加 `tags` 和 `tagSearchText`。
- `20260729130000_add_upload_duplicate_resolution`：为 UploadSession 添加可空 `duplicateResolution`。

两项均为 additive migration。没有删除或重命名字段，没有 migration down。真实 rollback 后，final6-r3 已在 28 migration schema 上正常启动并通过数据与搜索检查。

## Artifact

- Release ID：`stage59-local-20260729-final7-r1`。
- Artifact SHA-256：`9cdd35e26451b48685c765416c90434fda50e2bb7cc278e26a1f12730d8f52d3`。
- Artifact 大小：674,267 bytes。
- Source commit：`7c271e11646d`。
- Migration 数量：28。
- required-files 条目：27。
- bootstrap 文件：14。
- 本地 builder 和独立 verifier：退出码 0。
- Ubuntu 传输后 artifact、manifest、bootstrap、路径边界、符号链接、secret scope 和 extended metadata 检查：全部 PASS。
- Ubuntu 验证完成前没有创建 release、执行 migration 或切换 current。

## 只读门禁与命令输入修正

第一次只读门禁错误地组合了 `ssh -tt`、交互式 sudo 和 heredoc。sudo 未获权，脚本没有开始；后续只读核验确认该失败没有造成 current 切换、服务重启、数据库写入或 release 创建。

后续统一采用“Mac 本地无秘密脚本 -> `bash -n` -> scp -> 独立 `ssh -t ... sudo bash /var/tmp/script`”，SSH 和 sudo 分别通过真实交互认证。没有使用 `sudo -S`、密码管道、askpass、环境变量密码或 sudoers 修改。

发布前只读门禁通过：

- current 为 final6-r3，candidate 不存在。
- final6-r3 和 20260724-initial 保留。
- backend、health、readiness、frontend、Nginx 均正常。
- uploads：2 个文件 / 104 字节。
- public table：20；成功 migration：26。
- KnowledgePackage：5 个有效记录。
- FileAsset：10；FileVersion：11；PackageFile：11。

## 备份配置阻塞解除

最初 `/etc/enterprise-knowledge-workbench/backup.env` 含占位符，因此 Stage 59I 曾被正确阻塞；在门禁解除前没有上传 artifact 或发布。

只读 PostgreSQL 审计确认：

- 数据库：`manufacturing_knowledge_workbench`。
- database owner：`knowledge_app`。
- public schema owner：`pg_database_owner`。
- 20 个 public table 均由 `knowledge_app` 拥有。
- migration 执行身份按 table owner 推断为 `knowledge_app`。
- 原先不存在专用备份角色。

随后创建专用角色 `knowledge_backup`：

- LOGIN、NOSUPERUSER、NOCREATEDB、NOCREATEROLE。
- 不拥有业务数据库。
- 仅具备当前数据库 CONNECT、public schema USAGE、现有表/sequence SELECT。
- 为实际 owner `knowledge_app` 设置未来表和 sequence 的相同只读 default privileges。

数据库密码由用户在真实终端隐藏提示中设置；脚本、命令、Git 和报告均不含密码。PGPASSFILE 只含一条限定 host、port、database、user 的记录，owner/group 与 trusted backup 运行身份一致，mode 600；未读取或输出其内容。

`backup.env` 已配置 BACKUP_ROOT、UPLOAD_ROOT、PGHOST、PGPORT、PGDATABASE、PGUSER、PGPASSFILE：

- 无占位符，不直接存储数据库密码。
- owner/group 正确，mode 600。
- BACKUP_ROOT、UPLOAD_ROOT、release/current 路径边界通过。
- 备份账号连接、受限属性、当前/未来只读权限和 schema-only pg_dump 权限检查通过。

## Stage 59I 新备份

使用 trusted `backup-native.sh` 创建新发布前备份：

`/var/backups/enterprise-knowledge-workbench/stage59i-pre-release/20260729T083147Z`

验证结果：

- 文件数：4。
- PostgreSQL custom-format dump 可读取。
- uploads archive 可读取。
- manifest 完整，SHA-256 匹配。
- 备份目录和文件 owner/mode 通过。
- archive 内 uploads：2 个文件 / 104 logical bytes，与发布前基线一致。
- 备份位于批准的 BACKUP_ROOT，没有写入 release 目录。
- Stage 59H 历史备份保留。
- 备份完成后 current 仍为 final6-r3，candidate 仍不存在。

## 标准发布

发布前重新确认 artifact SHA、备份、current、candidate、数据库和 uploads 基线后，执行 trusted standard release：

- artifact verifier：PASS。
- `prisma migrate deploy`：两个新 migration 均成功应用。
- migration：26 -> 28。
- activation wait：attempt 1 pending，attempt 2 health/readiness pass。
- release exit code：0。
- automatic recovery：未触发。
- current 切换到 final7-r1。
- process cwd：final7-r1/backend。
- direct health、Nginx health、readiness、frontend：HTTP 200。
- Nginx config：PASS。
- 发布刚完成时 uploads 仍为 2 个文件 / 104 字节。

## Ubuntu 浏览器与真实 API 验收

使用真实 API、PostgreSQL 和开发系统管理员身份完成验收。专用知识包：

`STAGE59I-ACCEPTANCE-20260729T091336Z`

### Stage 60F

- 上传真实文件后创建 FileAsset/FileVersion，并自动选中。
- 加入知识包后只创建一个 PackageFile。
- PackageFile 检索标题、描述、标签刷新后保持。
- 按检索标题、描述、标签和当前实际文件名搜索，均返回同一知识包并显示正确命中原因。
- 卡片同时显示关系级检索标题和当前 FileVersion 实际文件名。

### Stage 61A

- 弹窗右上角显示“暂不加入 | 添加到知识包”。
- 未选择时添加按钮 disabled；上传后自动选中并可直接加入。
- 已关联文件 disabled 且标记“已关联”。
- 不再显示 metadata-only“新建文件资产”，底部无重复操作。

### Stage 61B

- 已关联 BCC 文件删除被拒绝并显示关联保护提示。
- 专用未关联文件上传后选择“暂不加入”，PackageFile 数未增加。
- 第一次取消删除时未删除；第二次确认后提示软删除并从正常列表消失。
- FileVersion 保留，有效 PackageFile 为 0。

### Stage 61C

- 首次上传冲突测试文件创建 54 B 未关联资产。
- 第二次上传 75 B 同名同类型文件出现单候选冲突。
- “忽略并继续上传”显式创建第二个未关联 FileAsset。
- 第三次上传列出两个候选，默认未选择，替换按钮 disabled。
- 明确选择 54 B 资产后，新增 FileVersion 并设为当前版本；旧版本保留。
- 两个冲突资产均未自动加入知识包，没有重复 PackageFile。

浏览器 Console 错误列表实际采集为 0。没有虚构未采集的原始 Network 日志。

## 发布后只读审计

纠正审计断言后，完整只读审计退出码 0：

- uploads：7 个文件 / 417 字节。
- public table：20；成功 migration：28。
- KnowledgePackage：物理总数 7、有效 6、历史软删除 1。
- FileAsset：14；FileVersion：16；PackageFile：12。
- 本轮验收知识包：1；有效关系：1。
- Stage 60F 身份关系断言：1。
- 专用软删除资产：1；版本：1；有效关系：0。
- 冲突资产：2；总版本：3；当前版本：2；有效 PackageFile：0。
- 验收 upload session：5 个 COMPLETED、0 个未完成。
- CREATE_NEW、replace、soft-delete、override audit 均为 1。
- 标题、描述、标签、当前文件名搜索：HTTP 200。
- 空搜索：HTTP 200，total=0。
- 激活后意外 API 400：0；API 500：0；预期 409：4。
- backend error-priority journal：0。

第一次审计失败不是产品失败：查询错误地把 FileAsset 的 `isEnabled=false` 当作软删除必要条件，并把物理知识包总数与有效数混用。只读探针确认实际软删除语义仅依赖 `deletedAt`；第 7 条知识包是 2026-07-27 已软删除的既有 BCC 记录，不是本轮重复创建。修正后全部断言通过，没有修改数据。

## 受控 Rollback

执行 final7-r1 -> final6-r3：

- trusted target policy：MODERN。
- rollback exit code：0。
- activation wait：attempt 1 pending，attempt 2 pass。
- 数据库未执行 migration down，保持 20 tables / 28 migrations。
- final6-r3 active/running，Result=success，ExecMainStatus=0。
- process cwd：final6-r3/backend。
- direct health、Nginx health、readiness、frontend：HTTP 200。
- Nginx config：PASS。
- uploads：7 个文件 / 417 字节。
- 验收知识包、PackageFile 和当前 FileVersion 关系均保留。
- 按包名和当前实际文件名搜索：HTTP 200，验收知识包可检索。
- final6-r3 在 28 migration schema 上的兼容性：PASS。
- final7-r1 release 保留；automatic recovery 未触发。

前两次 wrapper 扩展检查失败均由检查脚本本身导致，并非 rollback 或产品失败：第一次缺少子项输出；第二次使用了不存在的 `/api/v1/health*`，得到 404。trusted 契约实际为 `/health` 和 `/health/ready`。两次均由 wrapper 使用 trusted rollback 自动恢复 final7-r1；修正 URL 后完整通过。

## 最终重新激活

执行 final6-r3 -> final7-r1：

- trusted target policy：MODERN。
- reactivation exit code：0。
- activation wait：attempt 1 pending，attempt 2 pass。
- current 最终指向 final7-r1。
- backend active/running，Result=success，ExecMainStatus=0。
- process cwd：final7-r1/backend。
- direct health、Nginx health、readiness、frontend：HTTP 200。
- Nginx config：PASS。
- 数据库：20 tables / 28 migrations。
- uploads：7 个文件 / 417 字节。
- 最终数据库验收指标与发布后审计一致。
- 标题、描述、标签、当前文件名搜索：均为 HTTP 200。
- Stage 59I 新备份再次验证通过。
- final6-r3 和 20260724-initial 保留。
- migration down：未执行。
- automatic recovery：未触发。

## 数据前后对比

| 指标 | 发布前 | 浏览器验收及最终状态 | 说明 |
| --- | ---: | ---: | --- |
| public table | 20 | 20 | 无表删除 |
| 成功 migration | 26 | 28 | 两个 additive migration |
| uploads 文件数 | 2 | 7 | 5 个验收上传 session 均完成 |
| uploads 字节数 | 104 | 417 | 仅本阶段命名验收文件新增 |
| 有效 KnowledgePackage | 5 | 6 | 新增 1 个验收知识包 |
| FileAsset | 10 | 14 | 包含冲突 CREATE_NEW；软删除资产仍物理保留 |
| FileVersion | 11 | 16 | 替换新增版本，历史版本保留 |
| PackageFile | 11 | 12 | 仅验收知识包新增 1 条关系 |

验收数据按要求保留，没有删除现有用户数据或物理文件。

## 安全与未修改事项

- Stage 59I 远端临时清理安全门禁通过；删除 9 个明确白名单脚本和 `/var/tmp/stage59i-final7-r1-transfer`。
- 清理后 `/var/tmp` 中 `stage59i*` 项为 0；current、final7-r1、final6-r3、20260724-initial 和 Stage 59I 新备份均保持不变。
- 临时清理没有数据库写入或服务重启，没有删除 release、备份、uploads 或浏览器验收数据。
- 未输出或记录 SSH 密码、sudo 密码、数据库密码、backend.env、DATABASE_URL、PGPASSFILE 内容、storageKey 或绝对存储文件路径。
- 未使用 backend 应用密码替代备份账号。
- 未修改 sudoers、systemd、Nginx 或真实 backend/frontend env。
- backup.env 仅完成本阶段批准的非秘密配置。
- 未物理删除 FileVersion 或 uploads 文件。
- 未级联删除 PackageFile，未合并历史重复 FileAsset。
- 未修改 Stage 60F 文件身份和搜索语义。
- 未覆盖 final6-r3，未删除 initial release 或历史备份。
- 未执行 Git commit/push。

## 已知风险

- 本轮 browser acceptance 产生了明确命名的持久验收数据，按要求未清理；后续如需清理，必须使用单独审核的数据清理方案。
- rollback 只回滚应用代码，不回滚数据库。此次已真实证明 final6-r3 可在当前 28 migration schema 上运行；未来若引入非 additive migration，必须重新评估。
- Prisma 6 输出 `package.json#prisma` 配置弃用警告，不影响本次发布，升级 Prisma 7 前需迁移到 Prisma config 文件。

## 下一步建议

Stage 59I 已完成，可结束 Stage 59 内网发布路线。本报告不自动开始 Stage 62、Office 文件预览或新的 release。后续工作应另行确认范围，并继续使用独立凭据、发布前新备份、artifact 验证、activation wait 和真实 rollback 门禁。
