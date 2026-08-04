# 接手人员请从本文件开始阅读

Enterprise Knowledge Workbench 是面向企业内部知识包、文件版本、检索、权限、审计和 Office 文档预览的工作台。前端、NestJS 后端、PostgreSQL、持久 uploads、LibreOffice PDF 转换、Nginx 和 systemd 已在内网验收环境形成完整业务闭环。

当前正式运行的是 `stage63a-operation-log-ui-20260731T034352Z-final10-r1`。该服务器仍是内网架构和业务闭环验收环境，不是已经完成公司身份、域名和运维接管的正式生产环境；认证仍为 development provider，不是公司正式 SSO。

Stage 63G-B 已完成重试 migration 兼容修复和 Ubuntu 28→29 migration，但 final11-r2 因服务器 frontend.env 与制品构建配置 SHA 不一致而未激活；current 仍保持上述 final10，数据库为 29 个成功 migration 名称并保留 1 条回滚历史记录。详见 [Stage 63G-B 报告](../reports/stages/stage-60-63/STAGE_63GB_RETRIED_MIGRATION_RECONCILIATION_AND_FINAL11_R2_RELEASE_REPORT.md)。

## 推荐阅读顺序

1. [START_HERE](./START_HERE.md)
2. [交接阅读包](./HANDOVER_READING_PACK.md)
3. [当前系统基线](./CURRENT_SYSTEM_BASELINE.md)
4. [生产交接指南](./PRODUCTION_HANDOVER_GUIDE.md)
5. [管理员首日清单](./ADMIN_FIRST_DAY_CHECKLIST.md)
6. [原生 Linux 部署指南](../deployment/NATIVE_LINUX_DEPLOYMENT_GUIDE.md)
7. [标准发布与回滚指南](../deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md)
8. [备份与恢复指南](../deployment/BACKUP_AND_RECOVERY_GUIDE.md)
9. [监控与事故响应指南](../deployment/MONITORING_AND_INCIDENT_RESPONSE_GUIDE.md)
10. [正式公司上线待办](./FORMAL_PRODUCTION_GAPS.md)

完整历史证据从 [Stage 报告总目录](../reports/README.md) 查阅；日常操作以本目录和 `docs/deployment` 下的功能手册为准，不要从早期 Stage 报告复制旧命令。

## 正式上线仍缺少

公司服务器与网络边界、正式域名和 TLS、正式 PostgreSQL 实例及凭据、SSO、正式管理员和角色映射、公司制品链、集中日志和监控、RPO/RTO 与异地备份、LibreOffice 补丁责任以及安全审批。详见 [正式公司上线待办](./FORMAL_PRODUCTION_GAPS.md)。

## 故障和日常操作入口

- 健康、日志、容量、告警和事故处理：[监控与事故响应指南](../deployment/MONITORING_AND_INCIDENT_RESPONSE_GUIDE.md)
- 发布、激活、回滚和兼容性判断：[标准发布与回滚指南](../deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md)
- 备份、验证与恢复演练：[备份与恢复指南](../deployment/BACKUP_AND_RECOVERY_GUIDE.md)
- 管理责任、凭据归属和接管流程：[生产交接指南](./PRODUCTION_HANDOVER_GUIDE.md)

## 绝对禁止

- 不得在共享或生产数据库执行 `prisma migrate reset`、`migrate dev`、`db push`、migration down、自动 seed 或破坏性 SQL。
- 不得手工覆盖 `current` release，不得删除 uploads、历史 release 或备份来解决故障。
- 不得把真实密码、token、Cookie、私钥、`DATABASE_URL` 或 env 正文写入 Git、工单正文或聊天记录。
- 未完成公司 SSO、TLS、监控和正式凭据接管前，不得把当前环境描述为正式生产。
