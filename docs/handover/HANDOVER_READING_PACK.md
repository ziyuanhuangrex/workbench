# Enterprise Knowledge Workbench 交接阅读包

本文是接手人员的系统摘要，不替代详细操作手册。涉及命令、参数、审批和恢复步骤时，以链接的功能手册为准。

## 系统用途和业务闭环

工作台管理知识包及其文件关系，支持文件上传、同名冲突处理、版本管理、检索、收藏、最近使用、角色权限、操作审计、原文件下载以及 PDF、图片和 Office 文件预览。当前 Ubuntu 内网验收环境已完成这些主流程以及备份、标准发布、受控回滚和重启持久性验收。

## 运行关系

```text
Browser
  -> Nginx (SPA + /api/v1 reverse proxy)
  -> NestJS backend (systemd, non-root)
     -> PostgreSQL (metadata, permissions, audit records)
     -> persistent uploads (original files)
     -> LibreOffice headless -> Office preview PDF cache
```

Nginx 可用不代表后端和数据库就绪；systemd `active` 也不能替代 `/health/ready`。Office 预览还依赖原文件、受支持的 LibreOffice 包和独立 cache。

## 源码、tag 和 release

- Stage 63B 证据基线：`8de8aa471d8f39e3e1dbe0a734680259e0ff14c4`
- final10 源码：`997dfd7c0209c8fa11f8d09632f136b18176faeb`
- final10 tag：`stage63a-operation-log-ui-final`
- Stage 63 基础 tag：`stage63-handoff-final`
- 当前 release：`/opt/enterprise-knowledge-workbench/releases/stage63a-operation-log-ui-20260731T034352Z-final10-r1`

`/opt/enterprise-knowledge-workbench/current` 是原子切换的符号链接。release 目录是不可变代码快照；配置、数据库、uploads、cache 和备份位于 release 外。不得在已激活 release 中直接编辑文件。

## 数据库和配置原则

PostgreSQL 当前基线为 20 个 public tables、28 个 migration。发布只执行经过评审的 migration deploy；代码回滚不自动执行 migration down。禁止 reset、migrate dev、db push、自动 seed 或以删库解决兼容问题。

真实环境变量只进入服务器受限文件和公司密码库。前端 `VITE_*` 会暴露给浏览器，不能保存秘密。Git、artifact、报告和聊天不得包含真实 env、密码、token、私钥或完整连接串。

## 备份、发布和回滚

发布前同时验证 PostgreSQL、uploads、配置状态和 release 映射的备份。artifact 必须来自 clean commit，带 manifest 和 SHA-256，并通过本地及目标机验证。发布通过新目录和 `current` 原子切换完成；回滚只切换到经兼容性审查的旧代码，不反向迁移数据库。

详细步骤：

- [原生 Linux 部署指南](../deployment/NATIVE_LINUX_DEPLOYMENT_GUIDE.md)
- [标准发布与回滚指南](../deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md)
- [备份与恢复指南](../deployment/BACKUP_AND_RECOVERY_GUIDE.md)

Stage 63C 更新了未来 artifact 的文档清单，使 `docs/deployment`、`docs/handover` 和 `docs/REPORT_INDEX.md` 随 artifact 提供；历史 `docs/reports` 只在 GitHub 保存。因为旧 final10 含旧 required-files 清单，未来新策略 release 如需回滚到 final10，必须先独立评审 required-files 兼容性，不得绕过 trusted rollback 检查。

## Office 预览

PDF 和图片可直接预览；DOCX、XLSX、PPTX 由受控 LibreOffice headless 转为派生 PDF。原文件存于 uploads，预览 cache 可重建，两者不能混淆。LibreOffice 更新、主机重启或 cache 策略变化后需重新验证三类 Office 当前/历史版本、下载 SHA 和孤儿进程。

## 认证边界

当前仍使用 development authentication，只适用于受控内网验收。正式公司上线必须接入公司认可的 OIDC、SAML、LDAP 或受信身份网关，完成签名、回调、claim、用户/部门/角色映射、禁用、登出和密钥轮换验证。

## 正式上线输入

公司需要提供服务器、网络 allowlist、域名/TLS、正式 PostgreSQL 与账号、SSO、管理员角色、GitLab/制品库、集中日志监控、RPO/RTO、异地备份、LibreOffice 补丁责任和安全审批。详见 [正式公司上线待办](./FORMAL_PRODUCTION_GAPS.md)。

## 常见故障入口

- 服务、readiness、日志、磁盘或告警：[监控与事故响应指南](../deployment/MONITORING_AND_INCIDENT_RESPONSE_GUIDE.md)
- 数据库或 uploads 恢复：[备份与恢复指南](../deployment/BACKUP_AND_RECOVERY_GUIDE.md)
- 发布失败或回滚：[标准发布与回滚指南](../deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md)
- 责任和凭据不清：[生产交接指南](./PRODUCTION_HANDOVER_GUIDE.md) 与 [凭据清单模板](./PRODUCTION_CREDENTIAL_INVENTORY_TEMPLATE.md)

## 绝对禁止操作

禁止破坏性 Prisma/SQL、手工覆盖 current、删除 uploads 或备份、把秘密写入 Git、放宽 release 权限、绕过 artifact/backup verifier、把 development auth 当作正式认证，以及在没有 migration 兼容性判断时回滚代码。
