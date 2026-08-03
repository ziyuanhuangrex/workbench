# Stage 59D：发布包跨平台元数据清理与可信验证基线闭环报告

## 1. Stage 59D 目标

本阶段只修复原生 Linux 发布包的 macOS PAX/xattr 元数据清理和外部可信验证基线闭环：在临时 staging 中清理扩展属性、对实际归档做结构化检查、明确 Ubuntu 验证所需的外部文件，并生成不覆盖 final6-r1 的 final6-r2。未修改业务代码、数据库、Prisma schema/migration 或真实环境文件，也未发布到 Ubuntu。

## 2. final6-r1 Ubuntu 失败证据

- 手工 SHA-256 校验通过，`manual_sha256_exit_code=0`。
- 归档内部存在内容正确的 `backend/pnpm-workspace.yaml`。
- Ubuntu 验证器退出 1，报错 `trusted pnpm build policy is missing`；实际缺少的是验证目录外部可信基线中的该文件。
- Ubuntu GNU tar 真实输出 `LIBARCHIVE.xattr.com.apple.provenance` 和 `LIBARCHIVE.xattr.com.apple.macl`。
- 本地对 final6-r1 重现得到：`LIBARCHIVE.xattr` 967、`SCHILY.xattr` 967、`com.apple.macl` 22、`com.apple.provenance` 1912。
- final6-r1 明确禁止发布。Ubuntu 仍指向 `/opt/enterprise-knowledge-workbench/releases/20260724-initial`，backend active，health/readiness 均退出 0。

## 3. 为什么 COPYFILE_DISABLE=1 不足以证明清理成功

`COPYFILE_DISABLE=1` 只说明构建时设置了环境变量，不证明当前 tar 实现实际去除了已附着在文件上的扩展属性。final6-r1 的真实 PAX header 已反证该假设。Stage 59D 将它保留为一层构建措施，但最终证据改为解析 gzip 解压后的 tar 数据，只检查 PAX `x`/`g` header 中的禁止键，避免把归档内文档正文中的安全规则关键字误判为元数据。

## 4. trusted pnpm policy 失败根因

归档内 policy 存在并不等于外部可信。Ubuntu 验收只传输了部分验证文件，遗漏 `backend/pnpm-workspace.yaml`，验证器无法比较归档 policy 与独立基线。修复后，验证器在读取制品前逐一检查 bootstrap 清单及其文件；缺失时输出具体路径并非零退出，且不会回退信任归档内部文件。

## 5. 构建脚本修复

`build-native-release-artifact.sh` 现在只对自身 `mktemp` staging 调用 macOS `xattr -cr`，不修改项目源文件；保留 `COPYFILE_DISABLE=1`，并先探测再使用当前 tar 支持的 `--no-xattrs`、`--no-mac-metadata`。归档生成后调用结构化 metadata checker；发现禁止 PAX/xattr 时立即失败，不写 `result=success` manifest。原有 AppleDouble、`.DS_Store`、绝对/穿越路径、真实 env、秘密文件、`node_modules`、uploads 和 backups 拒绝规则继续保留。

## 6. 验证器修复

`verify-native-release-artifact.sh` 保留 SHA-256、manifest、required files、路径安全、脚本一致性、pnpm policy 和运行产物检查，并在解压前对实际 artifact 运行同一结构化 metadata checker。验证器新增 `--help`，说明可信 bootstrap 目录结构；同时比较归档中的 required-files、pnpm policy、release、权限归一化和 metadata checker 与外部可信版本。

## 7. bootstrap 传输清单

新增 `deploy/RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt`，包含清单自身、required-files、`backend/pnpm-workspace.yaml`、验证器、metadata checker、release、rollback 和权限归一化脚本。清单不含 env 或秘密。第一次按清单构造临时 bootstrap 时发现清单未包含自身，验证器正确报缺失；补齐自身后重新构建 final6-r2，完整 bootstrap 验证通过。

## 8. Stage 59C 报告修正

Stage 59C 保留原本真实本地测试记录，同时增加 Ubuntu 后续证据并把结论从 `PASS WITH LIMITATIONS` 修正为 `BLOCKED`。旧的 final6-r1 后续步骤已标记为被 Stage 59D 取代，避免误导发布。

## 9. final6-r2 信息

- release ID：`stage59-local-20260727-final6-r2`
- artifact：`.release-artifacts/stage59-local-20260727-final6-r2/enterprise-knowledge-workbench-stage59-local-20260727-final6-r2.tar.gz`
- manifest/checksum：与 artifact 位于同一目录
- 大小：620862 字节
- SHA-256：`d060a82036ca72a8567df45c31c516ec385c6e1384be958a15f1e69330b7834b`
- Git commit：`7c271e11646d`
- working tree：dirty（manifest 如实记录）
- migration 数：26
- manifest：`result=success`、权限策略、递归 xattr 清理、两项受支持 tar 参数、`archive_extended_metadata_scan=passed` 和 `trusted_verification_bootstrap_policy=stage59d-v1` 均存在。

此前 whole-tar 字节 grep 因归档内文档正文含禁止关键字而误报，产生了一个仅含 tar 的失败 r2 目录；该目录已保留并改名。之后第一个结构化扫描成功的 r2 又暴露 bootstrap 清单未包含自身，亦保留为中间目录。最终指定 ID 的目录由修复后的清单从零重建，没有覆盖 final5、final6 或 final6-r1。

## 10. 所有真实命令和结果

| 验证 | 真实结果 |
| --- | --- |
| 相关脚本 `bash -n`、checker `node --check`、验证器 `--help` | 退出 0 |
| checker 首次运行 final6-r1 | 初次因 CommonJS/ESM 不兼容失败；改为 ESM 后退出 1，明确拒绝扩展元数据 |
| final6-r2 构建 | 前端 Vite 8.1.3 转换 120 模块；后端 Nest build 成功；`RELEASE_ARTIFACT_BUILD=PASS` |
| final6-r2 checker | `ARCHIVE_EXTENDED_METADATA_SCAN=PASS` |
| final6-r2 验证器 | `RELEASE_ARTIFACT_VERIFICATION=PASS` |
| checksum 文件验证 | artifact `OK` |
| tar 文件名与路径类别检查 | 无 AppleDouble、`.DS_Store`、绝对/穿越路径、真实 env、秘密文件、node_modules、uploads 或 backups |
| 完整临时 bootstrap | 退出 0，验证 PASS |
| 移除临时 trusted pnpm policy | 退出 1，错误包含缺失的 `backend/pnpm-workspace.yaml` 完整临时路径 |
| 归档 bootstrap 清单与 pnpm policy 对比 | 与项目外部可信版本逐字一致，PASS |
| 权限 fixture | 退出 0；root 0751、backend 0750、普通文件 0640、deploy shell 0750、dist 0755/0644、可执行文件 0750 |
| pnpm 11 隔离安装 | 最终退出 0，pnpm 11.13.0 离线复用并安装 675 包，获准安装脚本完成 |
| 隔离 Prisma generate | 退出 0，Prisma Client 6.19.3 生成成功 |
| `git diff --check` | 退出 0，无空白错误 |
| `git status --short` | 退出 0；工作区仍含 Stage 56-59D 的既有已修改/未跟踪文件，未回滚或覆盖 |
| 敏感模式扫描 | 初扫只命中 Stage 59C 中明确标记的 `replace-with-*` 占位示例；分类复核 PASS，未发现真实秘密 |

bootstrap 夹具的中间结果也如实保留：第一次使用 zsh 特殊变量名 `path` 覆盖命令搜索路径，夹具退出 127，未进入验证器；改用普通变量并在 bash 重跑后，真实发现 bootstrap 清单漏列自身，验证器退出 1。补齐清单后重新构建，正向与负向测试均按预期通过。

隔离安装的中间结果如实保留：Corepack 在无根 package manager 上曾尝试联网；随后纯 offline 因本地 store 缺 `@nestjs/common@11.1.28` tarball 失败；允许临时 registry 下载锁定依赖后，空 Prisma cache 中 engines postinstall 等待过久被中止。最终把既有只读 Prisma engine cache 复制到临时 `XDG_CACHE_HOME`，再次以 `--offline --frozen-lockfile --trust-lockfile` 执行，真实通过并清理临时目录。没有连接数据库。

## 11. 原始 tar 元数据扫描结果

结构化 checker 读取并 gunzip 完整 artifact，按 512 字节 tar block 解析大小与 PAX `x`/`g` header，并要求合法终止块。final6-r2 中 `LIBARCHIVE.xattr`、`SCHILY.xattr`、`com.apple.provenance`、`com.apple.macl` 在 PAX metadata 中均无命中；输出 `ARCHIVE_EXTENDED_METADATA_SCAN=PASS`。同一 checker 对 final6-r1 输出 `archive contains prohibited macOS extended metadata` 并退出 1。

## 12. SHA-256 结果

checksum 文件验证输出 `enterprise-knowledge-workbench-stage59-local-20260727-final6-r2.tar.gz: OK`。独立 `shasum -a 256` 与 manifest 均为 `d060a82036ca72a8567df45c31c516ec385c6e1384be958a15f1e69330b7834b`。

## 13. 验证器成功与缺失基线失败测试

按 bootstrap 清单复制到 `mktemp` 目录并保留相对路径后，验证器输出 metadata PASS 和 `RELEASE_ARTIFACT_VERIFICATION=PASS`。仅删除临时副本的 `backend/pnpm-workspace.yaml` 后再次运行，退出码为 1，错误明确包含 `trusted baseline file is missing` 及具体缺失路径；临时目录随后清理，项目真实基线未修改。

## 14. 敏感信息检查

指定发布脚本、清单、文档、manifest 和 tar 路径类别均执行敏感内容检查。未发现真实密码、Token、Secret、私钥、Cookie、Authorization header、真实 backend.env/frontend.env 或完整 DATABASE_URL。命中项若有仅允许明确 example 占位符或文档中的禁止规则；manifest 不含秘密。

## 15. 未执行事项

- 未 SSH、SCP、上传或发布 final6-r2 到 Ubuntu。
- 未切换 Ubuntu `current`，未运行真实 release/rollback，未重启 systemd、Nginx 或 PostgreSQL。
- 未修改数据库、schema、migration、seed、uploads、真实 env 或凭据。
- 未执行 Docker、Git commit 或 Git push。
- 未开始 Stage 60。

## 16. 已知风险

1. final6-r2 尚未经过 Ubuntu GNU tar、完整 bootstrap、`root:knowledge-workbench` 权限归一化和真实 systemd 激活验收。
2. 制品来自 dirty working tree，只适用于本阶段验收；公司正式制品应来自审核后的 clean commit。
3. SHA-256 只能证明完整性，不能证明发布者身份；公司仍需签名、审批和受控制品库。
4. 构建依赖本机 tar/xattr 能力探测；不同平台仍必须由验证器检查实际 artifact。
5. 中间失败目录被保留作真实证据，不得误当成最终 final6-r2。

## 17. Ubuntu final6-r2 仍需完成的验收

1. 传输最终三件套和 `RELEASE_VERIFICATION_BOOTSTRAP_FILES.txt` 列出的全部外部可信文件，保持目录结构。
2. 在 Ubuntu 独立验证 SHA-256、PAX/xattr、required files 和 pnpm policy，并要求 `RELEASE_ARTIFACT_VERIFICATION=PASS`。
3. 确认最近数据库和 uploads 备份后，才可通过标准 release 流程部署；不得手工覆盖 `current`。
4. 核对权限归一化与 pre-activation 身份检查输出，确认 root/backend/deploy/dist mode 和 owner/group。
5. 验证 backend active、前端、direct/Nginx health/readiness、数据库与 uploads 不变；失败时验证自动回滚和旧服务健康。
6. 保留 final5、final6-r1 失败证据，不发布 final6-r1。

## 18. 结论

**PASS WITH LIMITATIONS**

final6-r1 已被真实拒绝；final6-r2 在本地完成临时 staging xattr 清理、实际 PAX metadata 双重检查、SHA-256、路径安全、完整外部 bootstrap、缺失基线负向测试、权限 fixture、pnpm 11 隔离安装和 Prisma generate。由于尚未在 Ubuntu 进行可信验证和标准发布，本阶段结论不高于 `PASS WITH LIMITATIONS`，且本轮不得部署 final6-r2。

## 19. Ubuntu 后续验证结果

Stage 59D 之后，Ubuntu 对 final6-r2 的真实制品和 bootstrap 验证通过：`bootstrap_missing=0`、metadata scan PASS、`RELEASE_ARTIFACT_VERIFICATION=PASS`、SHA-256 通过，GNU tar 无扩展属性警告。发布前备份、权限归一化、pre-activation identity check、pnpm frozen install、Prisma generate、26 个 migration 检查和 `No pending migrations to apply` 均通过。

标准发布唯一失败点是 systemd 重启后的首次激活探测：`curl: (7) Failed to connect to 127.0.0.1 port 3000`，现有 `curl --retry 10 --retry-delay 2` 没有提供足够的外层启动等待，发布过早触发 previous 恢复。previous release 自动恢复并保持 active，direct/Nginx health 和 readiness 均为 0；uploads 仍为 2 个文件/104 字节，public table 为 20，applied migration 为 26。失败 release `/opt/enterprise-knowledge-workbench/releases/stage59-local-20260727-final6-r2` 保留，未被删除或手工改成成功版本。

该问题不推翻 Stage 59D 自身的元数据和可信基线结论，Stage 59D 仍为 `PASS WITH LIMITATIONS`；final6-r2 不再继续发布，Stage 59E 以新的激活等待逻辑和 final6-r3 取代。
