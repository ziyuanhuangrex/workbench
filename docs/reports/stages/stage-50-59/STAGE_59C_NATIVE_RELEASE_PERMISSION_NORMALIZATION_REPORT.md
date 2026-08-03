# Stage 59C：原生发布权限归一化与 final6 发布包修复报告

## 1. Stage 59C 目标

修复 macOS 发布包在 Ubuntu 解压后保留开发机 UID/GID 与 `0700`/`0600` 权限，导致 systemd 后端账号不能进入新 release 的问题。最终权限不再信任归档元数据，而由 `release.sh` 在 staging 完整后、切换 `current` 前统一设置和验证。本阶段不修改业务功能，不在 Ubuntu 发布 final6。

## 2. final5 真实失败证据

final5 已在本地和 Ubuntu 通过 SHA-256 与内容验证，Ubuntu `ubuntu_final5_verify_exit_code=0`。真实发布中 pnpm install、Prisma Client generate 和 26 个 migration 检查成功，数据库为 `No pending migrations to apply`，但 systemd 启动新版本失败：

- release 根：`0700 501:staff`
- backend：`0700 501:staff`
- `backend/dist/src/main.js`：`0600 501:staff`
- `backend/dist/src/config/config-check.js`：`0600 501:staff`
- `release_directory_traversable_exit_code=1`
- `config_check_readable_exit_code=1`
- `main_readable_exit_code=1`
- systemd：`Changing to the requested working directory failed: Permission denied`，`status=200/CHDIR`

`release.sh` 随后恢复 previous symlink。真实 current 回到 `/opt/enterprise-knowledge-workbench/releases/20260724-initial`，后端为 active/running，direct health、Nginx health 和 readiness 均为退出码 0。

## 3. 根因分析

Stage 59 构建脚本使用 `cp -a` 和 tar 组装内容，保留了 Mac 开发机 mode、UID/GID；final5 的归档本身通过内容校验，但发布流程没有在 Ubuntu staging 中重设 owner/group 和 mode。运行账号 `knowledge-workbench` 无法穿过 `0700` release 根或读取 `0600` 后端文件，因此 systemd 在进入 WorkingDirectory 时失败。该问题与 pnpm allowBuilds、migration 或业务代码无关。

## 4. Ubuntu 旧版本权限基线

- release 根：`0751 root:knowledge-workbench`
- backend 及后端内部目录：`0750 root:knowledge-workbench`
- 后端普通文件：`0640 root:knowledge-workbench`
- `deploy/scripts` 目录：`0755`
- 部署 shell：`0750 root:knowledge-workbench`
- 前端 `dist` 及其目录：`0755 root:knowledge-workbench`
- 前端静态文件：`0644 root:knowledge-workbench`

## 5. Nginx 与 backend 的不同访问需求

systemd 后端用户为 `knowledge-workbench`，可通过所属组进入 `0750` 私有目录并读取 `0640` 文件。Nginx 用户为 `www-data`，不属于 `knowledge-workbench` 组，其 root 是 `/opt/enterprise-knowledge-workbench/current/dist`。因此 release 根必须允许 other traverse 但不能列目录（`0751`），`dist` 必须为目录 `0755`、文件 `0644`。后端和其他非公开内容不开放 other 权限。

## 6. 实际修改文件

新增：

- `deploy/scripts/normalize-native-release-permissions.sh`
- `docs/reports/stages/stage-50-59/STAGE_59C_NATIVE_RELEASE_PERMISSION_NORMALIZATION_REPORT.md`

修改：

- `deploy/RELEASE_REQUIRED_FILES.txt`
- `deploy/scripts/build-native-release-artifact.sh`
- `deploy/scripts/verify-native-release-artifact.sh`
- `deploy/scripts/release.sh`
- `docs/deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md`
- `docs/REPORT_INDEX.md`

`rollback.sh` 经检查无需重写；它继续按更新后的可信清单要求目标 release 包含 Stage 59C 权限脚本。没有修改业务代码、Prisma schema、migration 或真实环境文件。

## 7. release.sh 权限归一化设计

时序固定为：安全解压、必需内容复查、后端 frozen install、Prisma Client generate、配置检查、`migrate deploy` 既有逻辑完成后，调用权限脚本；归一化与身份验证全部通过后才将 staging 移为目标 release、原子切换 `current` 并重启 systemd。

默认 owner/group 为 `root:knowledge-workbench`：

- release 根：`0751`
- 后端及其他非公开目录：`0750`
- 非执行普通文件：`0640`
- 原本存在执行意图的文件：`0750`
- `deploy/scripts` 目录：`0755`
- `deploy/scripts/*.sh`：`0750`
- `dist` 及内部目录：`0755`
- `dist` 普通文件：`0644`

脚本先根据原执行位区分普通文件和真实可执行文件，再收紧权限，因此不会把 node_modules 中平台二进制或 pnpm 命令入口统一改成不可执行。归一化失败触发既有 trap，仅清理 `.staging-*`，不创建目标 release、不切换 current、不重启服务。

管理员工具 PATH 补充为 `/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`，覆盖 Ubuntu `runuser` 和 macOS 本地逻辑测试所需的系统管理工具，不影响 systemd unit 的独立受控 PATH。

## 8. 发布前权限验证设计

`release.sh` 要求 `runuser` 存在，并在 current 切换前执行：

- `knowledge-workbench` 可穿过 staging release 根；
- 可进入 backend WorkingDirectory 和 `backend/node_modules`；
- 可读取 config-check.js 与 main.js；
- `www-data` 可进入 dist 并读取 index.html；
- Stage 57、58、59、59C 运维脚本仍存在。

任一检查失败立即非零退出并清理 staging。Mac 本地没有真实 `knowledge-workbench`/`www-data` 身份，本轮仅用命令替身测试流程分支；真实身份访问不能由字符串 grep 或本地 mode 推断代替，仍待 Ubuntu final6 验收。

## 9. macOS 扩展属性处理

Stage 59C 构建时设置了 `COPYFILE_DISABLE=1`，当时只通过 tar 文件名和解压后文件名检查 AppleDouble/`.DS_Store`，没有扫描原始 tar PAX header。manifest 记录：

- `macos_xattr_handling=COPYFILE_DISABLE=1`
- `release_permission_policy=stage59c-v1-root-0751-private-0750-0640-dist-0755-0644`

final6-r1 tar 列表和实际临时解压检查确实未发现 `._*` 或 `.DS_Store`，该本地结果保留；但它不足以证明 PAX/xattr 已清除。Ubuntu 后续原始 tar 扫描发现大量扩展属性，推翻了 Stage 59C 对 metadata 清理成功的判断。归档 owner/group 仍不作为 Ubuntu 权限依据。

## 10. final6 artifact 信息

第一次本地候选 `stage59-local-20260727-final6` 构建和内容验证成功，但发布模拟发现受控 PATH 缺少 `/usr/sbin`，macOS 无法解析 `chown`，该候选未作为交付制品。模拟在归一化阶段退出，current 未切换。修正后使用新的 final6 修订 ID重新完整构建：

- release ID：`stage59-local-20260727-final6-r1`
- artifact：`.release-artifacts/stage59-local-20260727-final6-r1/enterprise-knowledge-workbench-stage59-local-20260727-final6-r1.tar.gz`
- 大小：659565 字节
- SHA-256：`d2e1c85ba0a01ef318221b950d7a796aa7d2c5d56811a6304bcffcdf29f6378e`
- Git commit：`7c271e11646d`
- working tree：dirty（如实记录）
- pnpm：11.13.0
- migration：26 个目录

final5 和 Ubuntu 上的失败 release 均未删除或覆盖。

## 11. 实际执行的命令

| 命令 | 真实结果 |
| --- | --- |
| 变更脚本 `bash -n` | 退出 0 |
| 本地 0700/0600 权限 fixture 执行归一化脚本 | 退出 0，明确 PASS |
| 临时目录 `pnpm install --offline --frozen-lockfile` | 退出 0，pnpm 11.13.0 安装 675 个包 |
| 临时 Prisma CLI generate | 最终退出 0，生成 Prisma Client 6.19.3 |
| final6-r1 构建脚本 | 退出 0，前后端真实重建和三件套生成成功 |
| final6-r1 制品验证器 | 退出 0，`RELEASE_ARTIFACT_VERIFICATION=PASS` |
| tar AppleDouble/`.DS_Store` 扫描 | 无命中，PASS |
| tar 禁止路径扫描 | 无命中，PASS |
| final6-r1 临时解压内容检查 | 退出 0，PASS |
| 成功 release 临时模拟 | 退出 0，归一化与 pre-activation 检查分支均 PASS |
| 不存在 group 的归一化失败模拟 | 退出 1，current 未变、staging 已清理 |
| 身份检查失败模拟 | 退出 1，current 未变、staging 已清理 |

## 12. 每条命令真实结果

前端真实构建使用 Vite 8.1.3，转换 120 个模块并生成完整 dist；后端 `pnpm build` 退出 0。pnpm 隔离安装未出现 `ERR_PNPM_IGNORED_BUILDS`，四个批准依赖的安装脚本实际完成。

隔离 Prisma generate 首次通过 `pnpm exec` 时因 Corepack 试图查询 registry 而被网络沙箱阻断；直接运行安装出的 Prisma CLI 后又因新缓存缺少引擎尝试联网。将只读用户 Prisma 引擎缓存复制到同一临时目录后离线重试，退出 0。没有修改用户缓存或连接数据库。临时安装目录随后清理。

第一次 final6 候选的发布模拟因 PATH 缺少 `/usr/sbin` 正确失败；修复后重建 final6-r1，模拟和 mode 核验真实通过。没有把任何中间失败改写为成功。

## 13. 本地 fixture 权限测试结果

fixture 初始为 release/目录 `0700`、普通文件 `0600`、脚本与模拟 node_modules 工具 `0700`。归一化后真实 `stat` 结果：

- release 根：`0751`
- backend 目录：`0750`
- backend 普通文件：`0640`
- deploy shell：`0750`
- dist 目录：`0755`
- dist 文件：`0644`
- node_modules 模拟可执行文件：`0750`

fixture 测试退出 0 并清理。owner/group 使用当前 Mac 用户/组进行结构验证；未伪造 `root:knowledge-workbench` 或真实 `www-data` 访问通过。

## 14. 敏感信息检查结果

发布包禁止内容与源码指定范围扫描未发现真实密码、Token、Secret、私钥、Cookie、Authorization header、backend.env、frontend.env 或完整真实 DATABASE_URL。首次调用 ripgrep 时误用了 grep 的 `-E` 参数，工具报告参数解析错误，未把该次命令记为扫描通过；改用正确 ripgrep 语法重跑后只命中以下三个明确占位内容：

- `deploy/env/backend.demo.env.example` 的 `replace_with_*` URL；
- `deploy/env/backend.production.env.example` 的 `replace_with_*` URL；
- Stage 56 历史报告中明确标记为占位值的 `POSTGRES_PASSWORD=replace-with-*` 示例。

三项均不是可用真实秘密。manifest 只包含非敏感版本、哈希和策略摘要。

## 15. 未执行事项

- 未 SSH、SCP 或发布 final6-r1 到 Ubuntu。
- 未切换真实 current，未重启真实 systemd/Nginx/PostgreSQL。
- 未执行真实 Ubuntu `runuser` 身份访问检查。
- 未修改或删除 Ubuntu final5 失败 release。
- 未修改数据库、用户、密码、schema、migration、seed 或 uploads。
- 未执行 Prisma reset、db push、Git commit、Git push或 Docker。

## 16. 已知风险

1. 本地无法证明 Ubuntu 的 `root:knowledge-workbench` chown 和 `runuser` 访问结果。
2. final6-r1 来自 dirty 工作区，只适合本轮验收；公司正式制品仍应从审核后的 clean commit 生成。
3. release 执行账号必须具有 chown、runuser、依赖安装、migration deploy 和 systemd 管理权限。
4. pnpm node_modules 中包含 symlink；归一化不跟随外部 symlink，发布包验证阶段仍拒绝归档自带 symlink，pnpm 安装生成的链接需在 Ubuntu 实际运行中验收。
5. SHA-256 提供完整性但不提供发布者身份认证，公司仍需制品签名和审批。

## 17. Ubuntu final6 仍需执行的验收项目（已由 Stage 59D 取代）

本节原计划已因第 20 节的 Ubuntu 证据失效。final6-r1 明确禁止传输或发布；后续只能使用 Stage 59D 重新生成且本地可信验证通过的 final6-r2，并按完整 bootstrap 清单执行 Ubuntu 验收。

1. 传输 final6-r2 三件套及完整可信 bootstrap，在 Ubuntu 再次执行验证器并确认 SHA-256。
2. 确认 final5 失败 release继续保留，不手工 chmod 冒充成功。
3. 确认最新数据库和 uploads 备份后执行标准 release。
4. 确认输出 `RELEASE_PERMISSION_NORMALIZATION=PASS` 和 `PRE_ACTIVATION_PERMISSION_CHECK=PASS`。
5. 用 `stat` 验证目标 release 为 `0751 root:knowledge-workbench`、backend 为 `0750`、后端文件 `0640`、deploy shell `0750`、dist `0755/0644`。
6. 以 `knowledge-workbench` 验证 WorkingDirectory、main.js、config-check.js 和 node_modules；以 `www-data` 验证 dist/index.html。
7. 确认 current 仅在 final6-r2 标准发布全部成功后指向新 release，后端 active，direct/Nginx health、readiness 和前端均成功。
8. 核对 uploads 文件数量与字节数不变，数据库无意外 migration。
9. 验证失败时确认 previous 自动恢复且旧服务健康。

## 18. 独立业务问题记录

Ubuntu 旧版本日志中存在知识包 PUT 接口 `PrismaClientValidationError`。该问题不是 final5 的 `status=200/CHDIR` 原因，也不属于权限归一化范围。本阶段未读取、修改或测试该业务接口；应在后续独立业务阶段处理。

## 19. 结论

**BLOCKED**

本地权限归一化逻辑、构建、pnpm、Prisma 和模拟结果仍然有效，但 final6-r1 的 PAX/xattr 清理声明已被 Ubuntu 原始 tar 扫描否定；同时 Ubuntu 验证目录缺少外部可信 pnpm policy，验证器无法完成可信验证。final6-r1 明确禁止发布，Stage 59C 结论修正为 `BLOCKED`，等待 Stage 59D final6-r2 闭环。

## 20. Ubuntu 后续验证结果

1. final6-r1 手工 SHA-256 校验通过，`manual_sha256_exit_code=0`。
2. 归档内部真实包含 `backend/pnpm-workspace.yaml`，其 `packages`、`strictDepBuilds: true` 和四项 allowBuilds 内容正确。
3. Ubuntu 验证器退出 1，错误为 `trusted pnpm build policy is missing`。根因不是归档缺文件，而是验收传输目录没有按目录结构传输外部可信 `backend/pnpm-workspace.yaml`。
4. GNU tar 对 final6-r1 输出 `LIBARCHIVE.xattr.com.apple.provenance` 和 `LIBARCHIVE.xattr.com.apple.macl`；原始 tar 字节扫描命中 `LIBARCHIVE.xattr`、`SCHILY.xattr`、`com.apple.provenance` 和 `com.apple.macl`。
5. manifest 中的 `macos_xattr_handling=COPYFILE_DISABLE=1` 只能表示采用过该环境变量，不能作为实际清理成功证据。
6. final6-r1 不允许继续发布，也不允许通过手工 chmod 或忽略验证器绕过。
7. Ubuntu 当前仍安全：current 指向 `20260724-initial`，backend active，health 和 readiness 均退出 0。
