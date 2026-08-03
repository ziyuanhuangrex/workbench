# Stage 55：原生部署重启、上传下载与数据持久化验收报告

## 1. Stage目标

为已通过 Stage 54 的 UTM Ubuntu原生部署增加严格只读的自动检查入口，并提供后端、Nginx、PostgreSQL逐服务重启和Ubuntu整机重启后的人工持久化验收流程。本阶段不开发业务功能，也不自动重启、上传、下载或写数据库。

## 2. 开始前检查结果

用户提供的真实部署状态：后端systemd服务、Nginx和同机PostgreSQL正在运行；current指向 `/opt/enterprise-knowledge-workbench/releases/20260724-initial`；首页、`/health`、`/health/ready`、development认证、知识检索、资料维护和seed演示数据已人工验证。

代码与模板定向检查确认：

- `FILE_STORAGE_LOCAL_ROOT` 的demo/production模板均为 `/var/lib/enterprise-knowledge-workbench/uploads`；
- `LocalStorageAdapter` 以该根目录解析和读写storage key；uploads位于 `/var/lib`，不在源码或release中；
- PostgreSQL由外部系统服务和 `DATABASE_URL` 连接，数据不放在源码或release；
- systemd使用 `ProtectSystem=strict`，唯一 `ReadWritePaths` 是 uploads；
- unit包含 `WantedBy=multi-user.target`，支持systemctl enable；真实enabled状态仍需Ubuntu命令确认；
- Nginx没有uploads alias或autoindex；
- Nginx root为 `current/dist`，后端入口和配置检查产物路径为 Stage 53真实路径；
- 健康路径只有 `/health` 和 `/health/ready`，部署链路不存在 `/health/live`；
- release、rollback不删除旧release、uploads或数据库，也不自动seed。

## 3. 新增只读验收脚本

新增 `deploy/scripts/verify-native-deployment.sh`。默认参数：

```text
APP_URL=http://127.0.0.1
BACKEND_URL=http://127.0.0.1:3000
DEV_USERNAME=dev-system-admin
APP_ROOT=/opt/enterprise-knowledge-workbench
UPLOAD_ROOT=/var/lib/enterprise-knowledge-workbench/uploads
```

脚本使用 `set -euo pipefail`，逐项输出PASS/FAIL，失败立即非零退出，全部通过时只输出最终结论 `Native deployment verification passed`。

## 4. 脚本检查范围

脚本只读检查：

1. curl、systemctl、readlink和test命令存在；
2. backend、Nginx、PostgreSQL均active；
3. backend服务enabled；
4. current是软链接，真实目标存在且位于固定releases根下；
5. `current/dist/index.html`、`backend/dist/src/main.js`、`backend/dist/src/config/config-check.js`存在；
6. uploads存在，且不是 `/`、`/home`、`/root`、当前用户HOME根、任一 `/home/<user>` 根或release目录；
7. Nginx首页、Nginx health/readiness、后端直接health/readiness均成功；
8. 携带白名单格式 `x-dev-user` 的同源 `/api/v1/auth/me` 成功。

脚本允许输出current目标和uploads解析路径，但不读取或输出backend.env、DATABASE_URL、密码、Token、Cookie或响应正文。

## 5. 只读与安全边界

脚本不包含sudo、rm、seed、migration、数据库命令或systemctl restart/start/stop/reload；curl只发送GET，不上传、不下载文件内容、不创建、不修改、不删除业务数据。它不会修改current软链接、服务状态、release、uploads或数据库。

DEV_USERNAME限制为字母、数字、下划线、点和连字符，避免把异常换行注入HTTP Header。URL和路径参数始终引用。

## 6. PostgreSQL数据持久化验收策略

以应用已有数据进行只读对比：重启前记录一个稳定演示知识包ID、名称、文件数量和已上传验收文件的FileAsset/FileVersion标识；每次服务/整机重启后重新读取相同对象。不得再次seed、重置演示数据、删除知识包或直接向数据库写入验收记录。

PostgreSQL重启后 `/health/ready` 必须恢复成功，原知识包和文件关系必须保持不变。这同时验证数据库系统服务自启动和数据目录持久化。

## 7. 上传与下载持久化验收策略

人工验收允许通过现有UI上传一个专用小文件，记录文件名、大小、对象标识，并立即下载计算SHA-256。重启前后只读记录uploads文件数量和总字节数；逐服务和整机重启后再次下载同一对象，SHA-256必须与原文件一致。

脚本本身不上传或下载业务文件，不能假装完成人工内容一致性验收。验收文件不得在本阶段删除。

## 8. current release持久化验收

每次操作前后执行 `readlink -f /opt/enterprise-knowledge-workbench/current`，必须继续指向明确release `/opt/enterprise-knowledge-workbench/releases/20260724-initial`，除非用户另行执行了受控发布。验收脚本只解析和输出目标，不修改链接。

## 9. 服务重启验收流程

指南新增逐服务流程：依次重启backend、Nginx、PostgreSQL，每次等待active后运行完整只读脚本，再从Mac浏览器确认页面、知识包、上传对象和下载SHA-256。PostgreSQL重启期间短暂readiness失败是预期的，服务恢复后必须通过；不得用reset、migration或seed修复。

## 10. Ubuntu整机重启验收流程

重启前记录current目标、uploads文件数/大小、知识包和文件标识；由用户显式执行 `sudo reboot`。SSH恢复后检查三个服务、backend enabled、current目标，运行只读脚本并重新核对uploads、应用数据及下载SHA-256。

这部分必须在真实Ubuntu执行，Codex没有连接或重启虚拟机。

## 11. 修改文件清单

- `docs/deployment/NATIVE_LINUX_DEPLOYMENT_GUIDE.md`
- 已移动 Stage 报告中的失效路径引用（仅修正路径，不改写历史结果）
- `docs/reports/stages/stage-50-59/STAGE_55_NATIVE_DEPLOYMENT_RESTART_PERSISTENCE_ACCEPTANCE_REPORT.md`

## 12. 新增文件清单

- `deploy/scripts/verify-native-deployment.sh`
- `docs/REPORT_INDEX.md`

没有修改已有preflight、release、rollback、Nginx、systemd、package配置或上传业务代码。

## 13. 自动验证真实结果

执行日期：2026-07-24。

| 命令或检查 | 真实结果 |
| --- | --- |
| `bash -n deploy/scripts/preflight.sh deploy/scripts/release.sh deploy/scripts/rollback.sh deploy/scripts/verify-native-deployment.sh` | 通过 |
| 只读脚本危险命令/秘密模式检查 | 通过：无sudo、rm、seed、migration、数据库写入、服务重启、环境文件读取 |
| `/health/live`残留检查 | 通过，无匹配 |
| 脚本必需服务、产物、auth/me和成功文本静态检查 | 通过 |
| `pnpm test`（frontend） | 通过：135 tests |
| `pnpm run build`（frontend） | 通过：Vite 8.1.3，120 modules transformed |
| `test -f dist/index.html`（frontend） | 通过 |
| `pnpm test --runInBand`（backend） | 通过：45 suites，401 tests |
| `pnpm build`（backend） | 通过 |
| `test -f dist/src/main.js`（backend） | 通过 |
| `test -f dist/src/config/config-check.js`（backend） | 通过 |
| `pnpm typecheck`（backend） | 通过 |
| `pnpm lint`（backend） | 通过 |
| `NODE_ENV=test pnpm config:check`（backend） | 通过，未连接数据库或监听端口 |
| `git diff --check -- docs deploy` | 通过：本轮报告、索引和部署脚本无空白错误 |
| `git diff --cached --check` | 通过：已跟踪报告移动无空白错误 |
| `git diff --check`（全工作区） | 未通过：本轮开始前已有的 `.gitignore:37` 文件末尾空行被报告；本轮未修改该无关用户文件 |
| macOS直接运行验收脚本 | 按设计返回1：curl存在，systemctl不存在，输出明确FAIL且停止，没有伪造Linux结果 |

第一次辅助负向检查的zsh包装命令使用了zsh只读变量名 `status`，包装命令退出1；随后改用 `verify_exit` 重新执行并成功确认脚本在缺少systemctl时非零退出。该事件不涉及脚本实现错误或仓库修改。

## 14. 未执行或待执行验证

- Ubuntu上的 `verify-native-deployment.sh` 尚未执行；
- backend/Nginx/PostgreSQL真实重启尚未执行；
- Ubuntu整机重启尚未执行；
- 上传、下载及SHA-256人工验收尚未执行；
- PostgreSQL数据、uploads和current的重启前后对比尚未完成；
- 当前环境没有shellcheck，未执行shellcheck。
- 全工作区 `git diff --check` 仍被既有 `.gitignore:37` 文件末尾空行阻塞；为遵守保留无关工作区修改的要求，本轮没有改动该文件。本轮范围的 `git diff --check -- docs deploy` 已通过。

因此不得把本报告写成Stage 55最终验收通过。

## 15. Stage报告分类整理

本轮只按文件名、标题、目标/摘要、修改文件清单和结论盘点现存Stage报告，没有重新扫描业务源码。59份现存报告已统一归入：frontend 16份、backend 35份、deployment 6份、project 2份；其中24份从原 `docs/backend` 位置移入更准确的分类目录，并建立 `docs/REPORT_INDEX.md`。

已跟踪报告使用 `git mv`，未跟踪报告使用普通移动；未发现同名内容冲突。移动后的报告路径引用已同步修正，历史测试结果、未执行项和结论未改写。

`docs/backend/STAGE_39A_PREP_FAVORITE_RECENT_USAGE_E2E_BASELINE_REPORT.md` 在本轮开始前已经是用户删除状态，本轮没有恢复或替代该文件。

## 16. Ubuntu准确执行步骤

先运行基线：

```bash
cd /home/ziyuanhuang/workbench-source
bash deploy/scripts/verify-native-deployment.sh
sudo readlink -f /opt/enterprise-knowledge-workbench/current
sudo find /var/lib/enterprise-knowledge-workbench/uploads -type f | wc -l
sudo du -sb /var/lib/enterprise-knowledge-workbench/uploads
```

然后按指南第15节完成：上传/下载基线、依次重启backend/Nginx/PostgreSQL并每次运行脚本、最终执行Ubuntu reboot并再次运行脚本和数据对比。

## 17. 验收判定标准

只有同时满足以下条件才可最终通过：

- 每次只读脚本输出全部PASS及最终成功文本；
- backend服务enabled，三个服务在整机重启后自动active；
- 首页、health、readiness和auth/me持续成功；
- current目标未意外改变；
- PostgreSQL中的原知识包、FileAsset/FileVersion关系不丢失；
- uploads文件仍存在；
- 同一文件重启前后下载内容SHA-256一致；
- 没有通过seed、reset、删除或重新上传掩盖持久化失败。

## 18. 范围确认

未修改业务功能、UI、数据库Schema或migration，未执行seed、migrate dev、db push、migrate reset、演示数据重置、删除操作、Docker、Git commit或Git push。

## 19. 当前结论

Stage 55只读验收工具、人工重启流程和持久化判定标准已经完成，代码级回归通过。真实Ubuntu服务重启、整机重启和上传/数据库持久化仍待用户执行。

**Stage 55 条件完成，等待Ubuntu真实重启与持久化人工验收；不得据此标记为最终验收通过。**
