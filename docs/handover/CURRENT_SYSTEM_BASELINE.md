# 当前系统基线

本文件是交接目录中当前状态的唯一摘要。历史 release 和过程证据以 Stage 报告为准，不得把 final9 描述为当前运行版本。

## Git 与发布映射

| 项目 | 当前值 |
| --- | --- |
| Repository | <https://github.com/ziyuanhuangrex/workbench.git> |
| Stage 63B 证据基线 | `8de8aa471d8f39e3e1dbe0a734680259e0ff14c4` |
| final10 源码 commit | `997dfd7c0209c8fa11f8d09632f136b18176faeb` |
| final10 tag | `stage63a-operation-log-ui-final` |
| Stage 63 基础 tag | `stage63-handoff-final` |
| Stage 63H 源码 commit | `8889e78b8cee2c497ed0c8e8df0b50b006c94cf3` |
| Stage 63H tag | `stage63h-optional-workflow-final` |
| 当前 Ubuntu release | `/opt/enterprise-knowledge-workbench/releases/stage63h-optional-workflow-20260805T023908Z-final12-r1` |

`stage63a-operation-log-ui-final` 必须继续 peeled 到 final10 源码 commit；`stage63-handoff-final` 必须继续 peeled 到 `09af86b823c448d445e6a08c8d1427343e93cd9e`。

## 运行与持久状态

| 项目 | 基线 |
| --- | --- |
| 前端入口 | Nginx 静态 SPA，同源代理 `/api/v1` |
| 后端 | `enterprise-knowledge-workbench-backend.service`，非 root systemd 服务 |
| PostgreSQL | 20 public tables / 30 successful migrations + 1 rolled-back history row |
| 原文件 | `/var/lib/enterprise-knowledge-workbench/uploads` |
| Office cache | `/var/cache/enterprise-knowledge-workbench/office-preview` |
| 备份根目录 | `/var/backups/enterprise-knowledge-workbench` |
| 最新备份类别 | Stage 63I pre-release；实际目录以受限服务器 inventory 和 verifier 输出为准 |
| 运行身份 | 专用 backend service identity；配置和持久目录不属于 release |
| 认证 | development authentication，仅限受控内网验收 |

当前 final12-r1 已通过 Stage 63I 标准发布、可选工作流真实浏览器/API 验收、静态资源和 final12-r1 -> final11-r3 -> final12-r1 回滚闭环。最新证据见 [Stage 63I 报告](../reports/stages/stage-60-63/STAGE_63I_OPTIONAL_WORKFLOW_FINAL12_RELEASE_AND_FINAL_CLOSURE_REPORT.md)。

## 正式公司上线待办

尚需公司服务器和网络边界、正式域名/TLS、正式 PostgreSQL 实例与最小权限账号、公司密码库、SSO、正式管理员及角色映射、公司 GitLab/制品库、集中日志监控、RPO/RTO 与异地备份、LibreOffice 补丁责任和正式安全审批。这些是公司环境接入事项，不是当前工作台业务闭环缺失。详见 [正式公司上线待办](./FORMAL_PRODUCTION_GAPS.md)。
