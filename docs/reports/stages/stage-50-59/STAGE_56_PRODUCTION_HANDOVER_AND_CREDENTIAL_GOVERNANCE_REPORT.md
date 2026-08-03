# Stage 56：公司内网部署交接与凭据治理基础报告

## 1. Stage 56 目标

建立公司管理员可以接管的内网部署交接文档、凭据责任模板和验收清单，明确生产凭据重新生成、最小访问、轮换、撤销和应急恢复边界。本阶段不修改当前 Ubuntu 虚拟机真实凭据，不修改业务功能、数据库数据或 SSO 配置。

## 2. 实际检查的文件

仅检查了本阶段指定的直接相关范围：

- `.gitignore`
- `.env.example`
- `backend/.env.example`
- `deploy/env/backend.demo.env.example`
- `deploy/env/backend.production.env.example`
- `deploy/env/frontend.demo.env.example`
- `deploy/env/frontend.production.env.example`
- `docs/REPORT_INDEX.md`
- `deploy/scripts/preflight.sh`
- `deploy/scripts/release.sh`
- `deploy/scripts/rollback.sh`
- `deploy/scripts/verify-native-deployment.sh`

没有重新扫描业务源码、数据库、历史 Stage 报告或真实环境文件内容。

## 3. 新增或修改的文件

新增：

- `docs/handover/PRODUCTION_HANDOVER_GUIDE.md`
- `docs/handover/PRODUCTION_CREDENTIAL_INVENTORY_TEMPLATE.md`
- `docs/handover/PRODUCTION_HANDOVER_CHECKLIST.md`
- `docs/reports/stages/stage-50-59/STAGE_56_PRODUCTION_HANDOVER_AND_CREDENTIAL_GOVERNANCE_REPORT.md`

修改：

- `docs/REPORT_INDEX.md`：加入 Stage 56 报告和三份交接文档链接。

未修改 `.env`、`backend/.env`、任何真实 `backend.env`/`frontend.env`，也未修改业务代码、数据库、migration 或部署脚本逻辑。

## 4. 公司接管模型

交接指南明确了 Linux 服务器管理员、PostgreSQL/数据库管理员、公司代码仓库管理员、SSO/身份系统管理员、工作台业务管理员以及 DNS/Nginx/TLS 管理员的职责，并列出服务器、仓库、数据库、systemd、上传目录、备份、监控日志和 SSO 等公司应接管资源。

管理员不需要知道开发者原来的个人密码。正式部署必须由公司重新生成生产凭据，交接完成后撤销或轮换开发者个人生产权限；至少建立两个公司控制的工作台管理员账号。

## 5. 凭据治理原则

- 凭据类别、创建者、密码库/密钥系统位置、允许角色、轮换和恢复负责人已在清单模板中定义。
- `VITE_*` 构建变量会进入浏览器资源，明确禁止放置秘密。
- 后端运行凭据可以放在受限的 `backend.env`，但不得进入 Git。
- 生产不得使用 `AUTH_PROVIDER=development` 或 `x-dev-user`，必须接入公司认可的身份认证方式。
- 当前 `baidu-sso` 仍是 fail-closed 配置边界，不代表真实百度 SSO 已接入。
- 数据库应用密码遗忘时，直接由数据库管理员重置并同步受限环境文件，不要求找回旧密码；之后安全重启后端并执行健康检查。

## 6. Git 和敏感信息检查结果

### 6.1 忽略规则

规定的五个真实/本地路径均由 Git 忽略规则命中：`.env`、`.env.local`、`.env.docker`、`backend/.env`、`backend/.env.local`。现有 `.gitignore` 同时保留了 example 文件的例外规则。

### 6.2 已跟踪环境文件

`git ls-files` 发现既有 `.env.development`、`.env.test` 和 `.env.docker.example`。本轮没有读取或打印它们的秘密内容，也没有删除用户文件。脱敏结构检查显示前两个文件没有 `PASSWORD`、`SECRET`、`TOKEN`、`KEY` 或 `DATABASE_URL` 字段；`.env.docker.example` 仅包含 `replace-with...` 形式的占位值。它们不是生产凭据，但公司仓库管理员仍应在正式仓库导入前复核并决定是否将开发/测试配置移出 Git。

### 6.3 高风险内容扫描

规定的 `git grep` 扫描命中两类非秘密内容：

- `.env.docker.example` 中的 `POSTGRES_PASSWORD=replace-with-a-long-random-password`，明确是占位值；
- `backend/prisma/seed.spec.ts` 中用于测试的敏感词排除断言。

未发现私钥块、真实 `CLIENT_SECRET`、API Key、Access Token、Auth Token 或可直接使用的生产密码。新增三份交接文档未发现具体凭据模式。

## 7. 实际执行的命令及真实结果

| 命令 | 真实结果 |
| --- | --- |
| `git check-ignore -v .env .env.local .env.docker backend/.env backend/.env.local` | 通过，五个路径均被忽略 |
| `git ls-files \| grep -E '(^\|/)\.env($\|\.)\|(^\|/).*\.env$' \|\| true` | 输出既有 `.env.development`、`.env.test`、`.env.docker.example`、`.env.example`、`backend/.env.example` |
| 规定的 `git grep -nI -E` 高风险扫描 | 命中占位值和测试断言；未发现真实秘密 |
| 新增交接文档占位符/私钥/连接串检查 | 通过，无具体凭据模式 |
| `bash -n deploy/scripts/preflight.sh` | 通过 |
| `bash -n deploy/scripts/release.sh` | 通过 |
| `bash -n deploy/scripts/rollback.sh` | 通过 |
| `bash -n deploy/scripts/verify-native-deployment.sh` | 通过 |

没有执行密码轮换、账号修改、数据库写入、Prisma reset/db push、seed、Docker、Git commit 或 Git push。

## 8. 未执行事项

- 没有在当前 Ubuntu 虚拟机执行真实凭据变更；
- 没有接入或验证真实公司 SSO；
- 没有执行公司仓库导入、服务器权限交接或 TLS 证书部署；
- 没有执行备份恢复演练；
- 没有修改现有跟踪的开发/测试环境文件；
- 没有执行 Stage 57 工作。

## 9. 已知风险

已跟踪的 `.env.development` 和 `.env.test` 虽未检测到敏感字段，仍可能被误认为运行环境配置。公司代码仓库管理员应在正式导入前复核这两个开发/测试文件，必要时迁移为本地 fixture 或移出仓库；本阶段不擅自删除或改写它们。真实生产 `backend.env` 和 `frontend.env` 的权限、内容和密码库绑定仍需在公司环境中验证。

## 10. 公司正式部署前仍需人工完成的事项

1. 创建公司内部代码仓库和至少两名管理员权限。
2. 由公司分别生成 Linux、PostgreSQL、应用数据库、Git 发布、SSO、TLS 和业务管理员凭据。
3. 将后端秘密写入受限 `backend.env`，确认前端构建变量不含秘密。
4. 接入公司认可的 SSO，并确认 production 禁止 development/x-dev-user。
5. 验证 systemd、Nginx、健康检查、数据库备份和上传文件备份。
6. 完成恢复演练并记录 RTO/RPO、监控和日志责任人。
7. 交接双方确认后撤销开发者个人生产凭据。

## 11. 结论

**PASS WITH LIMITATIONS**

交接指南、凭据清单、验收 checklist 和索引已生成，Git 忽略与新增文档敏感信息检查通过，未发现真实秘密，也未修改当前虚拟机凭据。由于真实公司基础设施、SSO、凭据轮换、仓库接管及备份恢复尚未由公司管理员执行，不能将本阶段标记为无条件 PASS。
