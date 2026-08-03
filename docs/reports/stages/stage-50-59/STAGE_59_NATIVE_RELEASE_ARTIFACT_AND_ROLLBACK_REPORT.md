# Stage 59：标准原生发布包、版本一致性与回滚基础报告

## 1. Stage 59 目标

建立从 Mac 源码到 Ubuntu 原生部署的一体化发布包、内容清单、manifest、SHA-256、发布保护和代码回滚基础，消除 Stage 57/58 依赖人工 SCP 单个脚本造成的版本漂移。本阶段不执行真实 Ubuntu 发布或回滚。

## 2. 实际检查的文件

仅检查构建和原生部署直接相关内容：根 `package.json`、`pnpm-lock.yaml`，后端 `package.json`、`pnpm-lock.yaml`、构建产物路径、Prisma schema 与 migrations，`.gitignore`，现有 preflight/release/rollback/部署验收/备份恢复/监控诊断脚本，`deploy/systemd/`、`deploy/nginx/`、`deploy/env/*.example`，相关部署指南和 `docs/REPORT_INDEX.md`。项目不存在 `pnpm-workspace.yaml`；未扫描无关业务模块。

## 3. 新增或修改的文件

新增：

- `deploy/RELEASE_REQUIRED_FILES.txt`
- `deploy/scripts/build-native-release-artifact.sh`
- `deploy/scripts/verify-native-release-artifact.sh`
- `docs/deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md`
- `docs/reports/stages/stage-50-59/STAGE_59_NATIVE_RELEASE_ARTIFACT_AND_ROLLBACK_REPORT.md`

修改：

- `.gitignore`
- `backend/pnpm-workspace.yaml`（Stage 59B 补充）
- `deploy/scripts/release.sh`
- `deploy/scripts/rollback.sh`
- `docs/REPORT_INDEX.md`

四个 Stage 59 发布脚本均保持或设置为可执行。没有修改业务代码、Prisma schema 或 migration。

## 4. 现有 release 流程

修改前 `release.sh` 接受一个准备好的源码目录和 release ID，在服务器目标目录安装依赖、运行测试、构建前后端、执行 migration，然后用 `ln -sfn` 切换 `current`。它只能检查少数入口文件，无法证明源码、构建产物、migration 和 Stage 57/58 运维脚本来自同一版本，也没有发布包 SHA-256 或 manifest。

当前流程改为接收 `.tar.gz`、`.sha256`、`.manifest` 和 release ID。发布包先在独立 staging 验证，再进入 `releases` 并原子切换 `current`。

## 5. 发布必需内容

`RELEASE_REQUIRED_FILES.txt` 使用 `file:`、`dir:`、`glob:` 三种规则。清单包含完整前端 `dist/`、完整后端 `backend/dist/`、后端 package 与 lockfile、Prisma schema 和 migrations、Stage 57/58/59 脚本、systemd/Nginx 模板、env example 及部署文档。

开发中首次包只收录 `dist/index.html` 和两个后端入口，临时发布模拟真实发现缺少前端 assets 及 `config-validation.js`。该包未被采用；清单已改为完整复制两个构建目录，最终包可直接运行已构建配置自检。

## 6. 发布包排除内容

构建和验证脚本拒绝符号链接、`.git`、`node_modules`、真实 env、`.pgpass`、uploads、backups、dump、diagnostics、日志及常见私钥文件。只允许 example 配置模板。服务器 backend/frontend env、PostgreSQL、uploads 和备份均位于 release 外。

## 7. release ID 规则

默认 ID 为 UTC 时间戳加 12 位短 commit；也可显式提供。ID 必须以字母或数字开头，只含字母、数字、点、下划线和连字符，且不得包含 `..`。release 脚本还要求 ID 与 manifest 完全一致并拒绝已存在目标。

## 8. manifest 和 SHA-256

manifest 记录 UTC 构建时间、release ID、短 commit、工作区 clean/dirty、Node/pnpm 版本、前后端构建结果、前端构建配置 SHA-256、Prisma migration 数、包名、包大小和包 SHA-256。它不记录前端配置正文或路径。最终发布包三件套：

- release ID：`stage59-local-20260727-final4`
- 包大小：686981 字节
- 包 SHA-256：`5f75793519af25856fc3f4da2ab2b00a96e690bf93b092d570a5a68bfcc39861`
- Git commit：`7c271e11646d`
- 工作区状态：dirty（如实记录，未执行 Git 操作）
- Node.js：v24.18.0
- pnpm：11.13.0

最终本地包位于被 Git 忽略的 `.release-artifacts/stage59-local-20260727-final4/`。

## 9. 前端真实构建结果

最终构建由发布包脚本执行，使用 `deploy/env/frontend.demo.env.example` 作为本轮受控、无秘密的外部 Vite 配置。`pnpm run build` 退出码 0，Vite 8.1.3 转换 120 个模块，生成 `dist/index.html`、CSS 和 JavaScript assets。前端配置文件只参与构建，不进入包；其 SHA-256 写入 manifest，发布时与服务器 `frontend.env` 校验。

## 10. 后端真实构建结果

最终构建由发布包脚本在 `backend` 执行 `pnpm build`，退出码 0。`backend/dist/src/main.js`、`backend/dist/src/config/config-check.js` 及其依赖模块均进入包。未执行数据库连接或写入。

## 11. 本地发布包真实生成结果

最终 `build-native-release-artifact.sh` 输出 `RELEASE_ARTIFACT_BUILD=PASS`，`.tar.gz`、manifest 和 SHA-256 均真实生成。构建脚本要求绝对且不存在的输出目录，只允许 Git 工作区内 `.release-artifacts/`，并拒绝宽泛目录和覆盖。

第一次真实运行虽然前后端编译成功，但因 `.release-artifacts` 父目录尚不存在，末级 `mkdir` 返回非零。脚本改为安全创建专用目录层级后重新从头构建成功。该中间失败没有被记为通过。

## 12. 发布包验证结果

最终执行验证脚本退出码 0，输出 `RELEASE_ARTIFACT_VERIFICATION=PASS`。SHA-256、manifest、tar 可读性、路径逃逸、符号链接、可信必需清单、关键运行产物和禁止路径均通过。一个删除 `dist/index.html` 后重新生成校验信息的临时损坏包被明确拒绝，退出码 1，原因是前后端运行产物缺失。

验证器不只信任归档自带清单：归档清单必须与当前受控 `deploy/RELEASE_REQUIRED_FILES.txt` 逐字一致，防止发布包自行弱化规则。

## 13. Stage 57/58 文件是否包含

是。最终包和 tar 列表确认包含：

- Stage 57：`backup-native.sh`、`verify-native-backup.sh`、`restore-native-verification.sh`
- Stage 58：`check-runtime-health.sh`、`collect-safe-diagnostics.sh`
- Stage 59：构建、验证、release、rollback 四个脚本及必需文件清单

## 14. Prisma schema/migrations 是否包含

是。最终包包含 `backend/prisma/schema.prisma` 和完整 `backend/prisma/migrations/`，manifest 记录 26 个 migration 目录。发布脚本仅使用 `prisma migrate deploy`；未执行 reset、db push、migrate dev 或 seed。

## 15. release.sh 安全保护

- 先校验三件套、可信清单、manifest release ID 和前端配置 SHA-256。
- 要求管理员在确认当前备份后显式设置 `DB_BACKUP_CONFIRMED=yes`。
- backend/frontend env 必须可读且位于 release 外，不打包、不回显。
- 拒绝已有目标；先解压到 `.staging-*` 并复查内容。
- 使用锁文件安装后端依赖、生成 Prisma client、执行已构建 config-check 和 `prisma migrate deploy`。
- 使用固定受控 PATH 和 Node `renameSync` 原子替换 symlink。
- 切换后检查后端 active、health、readiness、Nginx 配置和前端首页。
- 激活失败时恢复 previous symlink、尝试重启旧代码并保留失败 release；不删除 release，不恢复数据库。

## 16. rollback.sh 安全保护

只接受一个安全 release ID，拒绝空值、`..`、`current`、`releases`、不存在目标和 releases 外符号链接。目标必须包含与当前可信策略一致的清单并逐项通过。脚本记录当前 release、原子切换、检查后端/health/readiness；失败会恢复原链接。它不删除 release、不执行 migration、不恢复数据库，并明确禁止 Prisma reset。

## 17. 临时模拟测试结果

所有模拟均位于 `/private/tmp/stage59-*`，使用无副作用命令替身，不使用 `/opt`、systemd、网络服务或数据库：

- 最终包成功 release：PASS，`current` 指向模拟的新 release。
- 最终包成功 rollback：PASS，`current` 恢复模拟 previous。
- 缺必需文件：退出 1。
- 重复 release ID：退出 1。
- 非法 release ID 与 `..`：退出 1。
- 指向 releases 外的回滚目标：退出 1。
- release 健康检查失败：退出 1，previous symlink 恢复，失败 release 保留。
- rollback 健康检查失败：退出 1，回滚前 symlink 恢复。
- frontend.env SHA-256 不一致：退出 1，在解压前拒绝。

## 18. Git 忽略结果

`.gitignore` 新增 `.release-artifacts/` 和 `.release-staging/`。`git check-ignore -v` 对测试 `.tar.gz`、`.manifest`、`.sha256` 三项均命中 `.release-artifacts/`，退出码 0。规则不影响清单、脚本、指南和报告提交。

## 19. 敏感信息扫描结果

最终包禁止路径扫描为 PASS。指定 `git grep` 只命中：

- `deploy/env/backend.demo.env.example`
- `deploy/env/backend.production.env.example`

两处均为名称明确的 example 文件，值为 `replace_with_*` / `replace-with-*` 占位符，不是真实秘密。未发现真实密码、完整真实 DATABASE_URL、Token、Secret、Cookie、Authorization header 或私钥。

## 20. 实际执行的命令

主要命令及真实结果如下（路径参数缩写不改变实际语义）：

| 命令 | 真实结果 |
| --- | --- |
| 11 个部署脚本逐一 `bash -n` | 全部退出 0，`ALL_SHELL_SYNTAX=PASS` |
| 构建脚本不带输出目录 | 退出 1，usage 拒绝 |
| 输出目录 `/`、`/etc`、`/var`、`/home` | 各退出 1，过宽目录拒绝 |
| 输出目录为 Git 根或 `deploy/` 子目录 | 各退出 1，只允许 `.release-artifacts` |
| 输出目录为已存在目录 | 退出 1，拒绝覆盖 |
| 首次本地构建包 | 前后端构建成功，但创建缺失父目录失败，整体退出 1 |
| 修正目录创建后重跑 | 退出 0；随后模拟发现包只含入口而不完整，未作为最终包 |
| 完整 `dist` 修正后的多轮重建 | 均退出 0；每轮在脚本变化后重新生成，最终以 `final4` 为准 |
| `FRONTEND_ENV_FILE=... build-native-release-artifact.sh ... final4` | 退出 0，前后端真实构建和三件套生成成功 |
| `verify-native-release-artifact.sh <final4 三件套>` | 退出 0，明确 PASS |
| 验证删除 `dist/index.html` 的损坏包 | 退出 1，缺运行产物拒绝 |
| `tar -tzf` 关键内容与禁止路径检查 | 必需脚本、产物、Prisma 均存在；禁止路径无命中 |
| 临时目录 release/rollback 模拟 | 成功、拒绝和失败恢复场景均符合第 17 节 |
| 前端配置哈希不匹配模拟 | 退出 1，未解压、未切换 |
| `git check-ignore -v` 三项 | 全部命中 `.release-artifacts/` |
| 指定 deploy/docs 高风险 `git grep` | 仅命中两个 example 占位 URL |
| Stage 59 范围 `git diff --check` | 退出 0 |

## 21. 每条命令的真实结果

所有非零结果均来自预期拒绝测试，或第 11 节记录的开发中间失败；没有将其伪造为成功。最终前端构建、后端构建、发布包生成、发布包验证、成功发布模拟和成功回滚模拟均退出 0。工作区 dirty 状态已进入 manifest，未提交或推送。

## 22. 未执行事项

- 未传输最终包到 Ubuntu。
- 未执行真实 `release.sh` 或 `rollback.sh`。
- 未切换真实 `/opt/enterprise-knowledge-workbench/current`。
- 未重启真实 systemd/Nginx/PostgreSQL。
- 未连接或修改数据库，未执行真实 migration deploy。
- 未执行 seed、Prisma reset、db push 或 migrate dev。
- 未删除真实 release、uploads、backup、diagnostics 或日志。
- 未执行 Git commit 或 Git push。

## 23. 已知风险

1. SHA-256 证明传输完整性，不证明发布者身份；公司环境仍应使用受控制品库、审批和制品签名。
2. 最终包来自 dirty 工作区，适合本地验收，不应直接作为公司正式制品；正式包应从已审核 clean commit 重建。
3. 发布时仍需从锁文件安装后端依赖，依赖公司 registry 可用性和供应链控制。
4. 代码回滚不会撤销 migration；所有 migration 必须向后兼容或另有审核方案。
5. rollback 的可信清单策略只接受 Stage 59 标准包。首次公司标准发布前，应建立一个经过验证的标准基线 release；旧的非标准 Ubuntu release 不能直接假定满足新清单。
6. `DB_BACKUP_CONFIRMED=yes` 是管理员确认门槛，不替代脚本化备份年龄和可恢复性证明。

## 24. Ubuntu 仍需人工完成的事项

1. 从审核后的 clean commit 以公司批准的 `frontend.env` 生成正式包。
2. 将三件套传入 Ubuntu 受限 staging，并在 Ubuntu 再次运行验证器。
3. 对比 manifest 中前端配置 SHA-256 与服务器 `frontend.env`。
4. 确认最近数据库和 uploads 备份已校验并可恢复。
5. 通过标准 release 流程发布，确认 `current`、systemd、health、readiness、Nginx、前端和只读业务。
6. 在隔离维护窗口用两个标准 release 演练成功回滚及失败恢复；不得回滚数据库。
7. 确认新 release 包含 Stage 57/58 脚本，从而消除人工 SCP 漂移。
8. 将制品、审批、保留和销毁纳入公司管理。

## 25. 结论

**PASS WITH LIMITATIONS**

本地前后端真实构建、统一发布包生成、manifest、SHA-256、内容与秘密边界验证、临时 release/rollback 成功和失败恢复模拟均已通过。由于本阶段按要求没有执行 Ubuntu 真实标准发布和回滚，不能给出无条件 PASS。完成第 24 节人工验收后方可升级结论。

## 26. Stage 59B：pnpm 11 构建依赖审批与标准发布修复

### 26.1 Ubuntu 第一次标准发布真实结果

用户在 Ubuntu 使用 pnpm 11.13.0 执行 final4 标准发布，依赖安装返回 `ERR_PNPM_IGNORED_BUILDS`，`release_exit_code=1`。被 pnpm 拒绝执行安装脚本的依赖为：

- `@prisma/client@6.19.3`
- `@prisma/engines@6.19.3`
- `prisma@6.19.3`
- `unrs-resolver@1.12.2`

失败发生在 staging 依赖安装阶段，发布脚本没有切换 `current`。真实 `current` 仍指向 `/opt/enterprise-knowledge-workbench/releases/20260724-initial`。

### 26.2 失败后的现网和持久数据状态

- 后端服务：active
- `health_after_release=ok`
- `readiness_after_release=ok`
- `frontend_after_release=ok`
- uploads：发布前后均为 2 个文件、104 字节
- 用户验收标记：`STAGE59_STANDARD_RELEASE=REVIEW_REQUIRED`

这证明安装失败不会触发 symlink 切换，Stage 59 的“先安装和验证、后激活”保护真实生效。没有数据库或持久文件损坏证据。

### 26.3 根因

pnpm 11 在 `strictDepBuilds` 下要求项目明确审批依赖构建脚本。Stage 59B 开始时，Git 已跟踪的 `backend/pnpm-workspace.yaml` 已包含四个 `allowBuilds` 项，但 Stage 59 的必需文件清单没有收录该文件，真实 final4 tar 列表确认其中不存在 `backend/pnpm-workspace.yaml`。因此 final4 在 `$staging/backend` 安装时读不到审批策略，Prisma 引擎、Client 和 `unrs-resolver` 安装脚本被拒绝。原文件也没有显式 `packages` 和 `strictDepBuilds`；Stage 59B 对其作了最小补全。问题不是发布包 SHA-256、前后端构建产物或 current 切换逻辑。

### 26.4 为什么不在服务器临时 approve-builds

没有在 Ubuntu 交互执行 `pnpm approve-builds`，也没有使用 `--all`、`dangerouslyAllowAllBuilds`、`ignore-scripts`、旧 `onlyBuiltDependencies`、`ignoredBuiltDependencies` 或关闭 `strictDepBuilds`。服务器临时审批会造成无法由源码和制品复现的隐藏状态，且可能扩大批准范围。审批策略必须进入源码、发布清单、制品验证和回滚检查。

### 26.5 allowBuilds 配置位置和内容

唯一配置文件为 Git 已跟踪的 `backend/pnpm-workspace.yaml`。`release.sh` 在 `$staging/backend` 执行 `pnpm install --frozen-lockfile`，因此该位置是 pnpm 实际读取的 workspace 根；没有在项目根创建第二份配置。Stage 59B 保留原有四项 allowBuilds，只补充最小 workspace scope、显式 strict 模式并将文件纳入制品契约。

```yaml
packages:
  - "."

strictDepBuilds: true

allowBuilds:
  "@prisma/client": true
  "@prisma/engines": true
  "prisma": true
  "unrs-resolver": true
```

`pnpm config get strictDepBuilds` 真实输出 `true`；`pnpm config get allowBuilds --json` 只返回上述四项且均为 `true`。未批准错误列表之外的依赖。

### 26.6 发布清单和脚本保护

- `deploy/RELEASE_REQUIRED_FILES.txt` 将 `backend/pnpm-workspace.yaml` 列为必需文件。
- 构建脚本按清单将其放入制品的 `backend` 目录。
- 验证器先检查本地受控策略，再要求归档策略与其逐字一致。
- 验证器要求 `strictDepBuilds: true`、四个精确 allowBuilds 项和恰好四项批准，并拒绝危险全量批准、通配批准及旧/绕过配置。
- `release.sh` 在依赖安装前再次比较 staging 与当前可信策略。
- `rollback.sh` 要求目标 release 包含并匹配当前可信策略。
- `release.sh` 继续使用 `pnpm install --frozen-lockfile`，没有交互审批命令。

### 26.7 pnpm 11 隔离安装真实结果

使用 `mktemp` 创建独立后端目录，只复制 `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml` 和 Prisma schema，不使用或删除项目现有 `node_modules`。

第一次安装因沙箱无法解析 npm registry 进入重试，人工中止，退出码 130；该结果不是 allowBuilds 错误。获得本轮受限网络访问后，从新的临时目录执行：

```bash
pnpm install --frozen-lockfile --reporter=append-only
```

真实结果：退出码 0，pnpm 11.13.0 安装 675 个包；`unrs-resolver`、`@prisma/engines`、`prisma`、`@prisma/client` 的安装脚本全部执行并完成，未再出现 `ERR_PNPM_IGNORED_BUILDS`。临时 lockfile 与项目 `backend/pnpm-lock.yaml` 完全一致，项目 lockfile和依赖版本未修改。

### 26.8 Prisma generate 真实结果

第一次 `pnpm exec prisma generate` 因沙箱不能更新时间戳到用户级 Prisma 缓存而退出 1；没有连接数据库。随后将 `XDG_CACHE_HOME` 指向同一临时目录，并关闭 Corepack 项目版本自动切换后重试：

```bash
COREPACK_ENABLE_PROJECT_SPEC=0 XDG_CACHE_HOME="$PWD/.cache" pnpm exec prisma generate
```

真实结果：退出码 0，读取 `prisma/schema.prisma`，生成 Prisma Client 6.19.3。临时安装、Client 和缓存目录随后安全清理。

### 26.9 前后端重新构建

final5 由构建脚本从头执行：

- 前端 `pnpm run build`：退出码 0，Vite 8.1.3 转换 120 个模块，完整生成 `dist/index.html` 和 assets。
- 后端 `pnpm build`：退出码 0，完整生成 `backend/dist/`。

没有以旧 `dist` 或现有 `node_modules` 代替本轮验证。

### 26.10 新制品

- release ID：`stage59-local-20260727-final5`
- 路径：`.release-artifacts/stage59-local-20260727-final5/enterprise-knowledge-workbench-stage59-local-20260727-final5.tar.gz`
- 大小：687613 字节
- SHA-256：`af2e93ea6676ddea3c0ceb3fec3ca2f3962a112331b9c2940bad00c1fe4cc3f2`
- Git commit：`7c271e11646d`
- Git 工作区：dirty（如实记录）
- Prisma migration：26 个目录

final4 未被覆盖。

### 26.11 新制品验证

`verify-native-release-artifact.sh` 对 final5 退出码 0，输出 `RELEASE_ARTIFACT_VERIFICATION=PASS`。SHA-256、manifest、可信清单、pnpm workspace/allowBuilds、完整前后端 dist、Prisma schema/migrations、Stage 57/58/59 脚本和禁止内容检查全部通过。新包不包含 node_modules、真实 env、uploads、backups、diagnostics、dump、日志或秘密。

### 26.12 Stage 59B 回归模拟

所有模拟均位于 `/private/tmp`，使用命令替身，不操作真实 `/opt`、systemd 或数据库：

- final5 标准 release：PASS。
- final5 rollback：PASS。
- 缺 `backend/pnpm-workspace.yaml`：退出 1。
- 缺 `unrs-resolver` allowBuilds 项：退出 1。
- 加入 `dangerouslyAllowAllBuilds: true`：退出 1。
- frontend env SHA-256 不一致：退出 1。
- 模拟 pnpm 安装失败：退出 1，`current` 保持 previous，目标 release 未创建。
- 模拟健康检查失败：退出 1，previous symlink 恢复，失败 release 保留。

### 26.13 未执行事项

- 未在 Ubuntu 执行第二次标准发布。
- 未执行真实 rollback 或切换真实 current。
- 未操作 systemd、Nginx、PostgreSQL、数据库、migration、seed 或 uploads。
- 未执行 approve-builds、Prisma reset、db push、Git commit 或 Git push。

### 26.14 Stage 59B 结论

**PASS WITH LIMITATIONS**

pnpm 11 构建脚本审批已作为唯一后端 workspace 策略进入源码、必需清单、final5 制品、发布前检查和回滚检查。隔离 frozen 安装与 Prisma generate 真实通过，final5 的前后端构建、生成、SHA-256、内容策略验证和回归模拟均通过。由于 final5 尚未在 Ubuntu 执行第二次标准发布，Stage 59/59B 继续保持 `PASS WITH LIMITATIONS`；只有 Ubuntu 发布和真实回滚验收成功后才能更新为 PASS。
