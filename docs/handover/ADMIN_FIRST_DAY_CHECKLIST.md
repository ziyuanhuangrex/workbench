# 管理员首日检查清单

## 访问与阅读

- [ ] 已获得公司代码仓库的个人最小权限账号，不共用个人 token
- [ ] 已阅读 [START_HERE](./START_HERE.md)
- [ ] 已阅读 [交接阅读包](./HANDOVER_READING_PACK.md) 和 [当前系统基线](./CURRENT_SYSTEM_BASELINE.md)
- [ ] 已核对 final10 release、源码 commit 和两个历史 tag 的映射
- [ ] 已定位配置模板，但未读取、复制或提交真实 env 正文
- [ ] 已获得公司密码库或密钥管理系统的适当权限

## 只读运行检查

- [ ] 已由授权管理员只读确认 backend、PostgreSQL 和 Nginx 状态
- [ ] 已同时确认 health、readiness 和首页，不以 systemd active 代替业务就绪
- [ ] 已确认 uploads 与 Office cache 路径、owner、mode 和容量边界
- [ ] 已确认备份根目录、最近一次已验证备份和保留策略
- [ ] 已确认数据库恢复负责人、uploads 恢复负责人和演练记录位置
- [ ] 已确认 SSO、TLS、集中监控和 LibreOffice 补丁责任人

## 维护边界

- [ ] 已确认不得直接修改 `current` 指向的 release 内容
- [ ] 已确认不得执行 reset、migrate dev、db push、migration down、自动 seed 或破坏性 SQL
- [ ] 已确认代码回滚不自动回滚数据库 migration
- [ ] 已确认真实密码、token、私钥、Cookie、`DATABASE_URL` 和 env 正文不得进入 Git 或普通聊天
- [ ] 首次维护、发布、升级或恢复演练前，将先创建并验证备份
- [ ] 在 SSO、TLS、正式凭据、监控和备份责任完成前，不把当前环境称为正式生产
