# Stage 53：原生 Linux 后端启动链路修正报告

## 1. 问题原因与 Ubuntu真实证据

Stage 53 已确认 NestJS真实入口为 `backend/dist/src/main.js`，并使用受控 PATH解决 Ubuntu 中 Node位于 `/usr/local/bin/node` 的问题。随后 UTM Ubuntu 24.04 ARM64 的真实 systemd启动暴露第二个阻塞项：

```text
ExecStartPre=/usr/bin/env pnpm config:check
EROFS: read-only file system, open
'/opt/enterprise-knowledge-workbench/releases/20260724-initial/backend/*tmp**'
```

systemd启用了 `ProtectSystem=strict`，release目录按设计只读。pnpm尚未执行项目的配置检查代码，就先进行了自身依赖状态检查并尝试在 release内写临时文件，因此启动前检查失败。问题不在 `config-check` 的业务逻辑，而在 systemd启动链路调用了会写工作目录的包管理器。

用户还已在 Ubuntu确认：Node.js 22.23.1、pnpm 11.13.0、Nginx、PostgreSQL和SSH正常；26个 migration已应用；后端 build成功；真实主入口为 `backend/dist/src/main.js`；Node和pnpm均位于 `/usr/local/bin`。

## 2. 真实构建产物

本轮执行 `cd backend && pnpm build` 成功，并真实确认以下两个文件存在：

```text
backend/dist/src/main.js
backend/dist/src/config/config-check.js
```

`config-check.ts` 已由现有 Nest/TypeScript构建生成 JavaScript，因此 systemd可以直接用 Node执行，不需要 pnpm或ts-node。

## 3. 为什么不能放宽 release 写权限

release应是不可变、可审查、可回滚的应用产物。关闭 `ProtectSystem=strict`、把 release加入 `ReadWritePaths`，或允许运行用户修改 current release，会扩大服务被利用后的写入范围，也会使线上代码与已审核构建产物发生漂移。这会破坏 Stage 52 的最小权限和可靠回滚设计。

因此本次没有放宽任何文件系统保护：

```ini
ProtectSystem=strict
ReadWritePaths=/var/lib/enterprise-knowledge-workbench/uploads
```

唯一可写业务路径仍是 uploads。修复方式是移除启动期包管理器，而不是赋予 release写权限。

## 4. 最终 systemd 启动链路

最终关键配置：

```ini
User=knowledge-workbench
Group=knowledge-workbench
EnvironmentFile=/etc/enterprise-knowledge-workbench/backend.env
Environment=PATH=/usr/local/bin:/usr/bin:/bin
ExecStartPre=/usr/bin/env node /opt/enterprise-knowledge-workbench/current/backend/dist/src/config/config-check.js
ExecStart=/usr/bin/env node /opt/enterprise-knowledge-workbench/current/backend/dist/src/main.js
ProtectSystem=strict
ReadWritePaths=/var/lib/enterprise-knowledge-workbench/uploads
```

systemd启动链路不再调用 pnpm、ts-node或自动安装依赖。Node通过受控 PATH解析，兼容 Ubuntu真实的 `/usr/local/bin/node` 和常见 `/usr/bin/node` 安装位置。

## 5. release 新增产物检查

`release.sh` 在 build完成、切换 current之前同时检查：

```bash
[[ -f dist/src/main.js ]]
[[ -f dist/src/config/config-check.js ]]
```

任一产物缺失即停止发布。发布阶段仍可在可写的新 release准备流程中使用 pnpm执行安装、测试、构建和受控 migration；pnpm不再进入 systemd运行时启动链路。

## 6. 修改文件清单

- `deploy/systemd/enterprise-knowledge-workbench-backend.service`
- `deploy/scripts/release.sh`
- `docs/deployment/NATIVE_LINUX_DEPLOYMENT_GUIDE.md`
- `docs/reports/stages/stage-50-59/STAGE_53_NATIVE_LINUX_ARTIFACT_PATH_CORRECTION_REPORT.md`

未修改 `preflight.sh`、`rollback.sh`、业务代码、Prisma schema、migration或seed。

## 7. 每个文件的具体修改

- systemd unit：ExecStartPre从 pnpm命令改为 Node直接执行 `dist/src/config/config-check.js`；其余安全限制和主入口保持不变。
- release脚本：新增编译后配置检查产物的存在性断言。
- 原生部署指南：说明启动期不得调用 pnpm/ts-node、EROFS排查方式，以及不能通过放宽 release写权限解决。
- Stage 53 报告：补充 Ubuntu真实 EROFS日志、根因、修正和补验步骤。

## 8. backend/package.json 与主入口

此前修正继续有效：

```json
"start": "node dist/src/main.js"
```

systemd主入口保持：

```ini
ExecStart=/usr/bin/env node /opt/enterprise-knowledge-workbench/current/backend/dist/src/main.js
```

## 9. 所有真实执行的验证命令及结果

执行日期：2026-07-24。

| 验证 | 真实结果 |
| --- | --- |
| `cd backend && pnpm build` | 通过 |
| `test -f dist/src/main.js` | 通过 |
| `test -f dist/src/config/config-check.js` | 通过 |
| `bash -n deploy/scripts/preflight.sh` | 通过 |
| `bash -n deploy/scripts/release.sh` | 通过 |
| `bash -n deploy/scripts/rollback.sh` | 通过 |
| 精确检查 ExecStartPre不含 pnpm或ts-node | 通过，无匹配 |
| 精确检查 ExecStartPre指向 `dist/src/config/config-check.js` | 通过 |
| 精确检查 release同时验证两个产物 | 通过 |
| 精确检查受控 PATH与主入口 | 通过 |
| 精确检查 `ProtectSystem=strict` | 保持不变 |
| 精确检查 `ReadWritePaths` | 仅 uploads，保持不变 |
| `git diff --check` | 通过 |

## 10. 未执行或失败的检查

当前 Codex/macOS环境没有 `systemd-analyze`，因此 `systemd-analyze verify deploy/systemd/enterprise-knowledge-workbench-backend.service` 未执行，没有伪造通过。

本轮未在 Ubuntu重新安装 unit、daemon-reload或真实启动；需要用户同步最新文件后补验。未运行完整 release流程，因为它包含服务器目录、systemd、Nginx和数据库发布操作。

## 11. 数据库与范围确认

本轮未修改或执行数据库、migration、seed、`migrate reset`、`migrate dev` 或 `db push`。未修改业务代码，未关闭文件系统保护，未增加 release写权限，未创建 Node软链接，未运行 Docker，也未执行 Git commit/push。

## 12. 是否建议继续 UTM Linux 部署

建议重新同步 unit与 release脚本并继续 UTM验证。已知 EROFS根因已经从 systemd启动链路移除，但在真实 Ubuntu服务成功启动前，Stage 53仍不应标记为最终验收通过。

## 13. 下一步人工验收步骤

1. 同步更新后的 unit、release脚本、指南和报告到 Ubuntu。
2. 执行 `pnpm build` 并确认两个 JavaScript产物存在。
3. 执行 `systemd-analyze verify deploy/systemd/enterprise-knowledge-workbench-backend.service`。
4. 安装最新 unit，执行 `systemctl daemon-reload`。
5. 重启 `enterprise-knowledge-workbench-backend.service`。
6. 用 `systemctl cat` 确认生效的 ExecStartPre直接调用 Node和 `config-check.js`，不含 pnpm。
7. 用 `systemctl status` 与 journald确认不再出现 pnpm临时文件 EROFS。
8. 检查 `/health` 与 `/health/ready`。
9. 确认 release目录仍只读、uploads仍是唯一应用写路径。
10. 以上通过后再将 Stage 53标记为验收通过。

**当前结论：Stage 53 已修正 systemd ExecStartPre 的只读文件系统阻塞，等待 UTM Ubuntu真实启动补验；不进入 Stage 54。**
