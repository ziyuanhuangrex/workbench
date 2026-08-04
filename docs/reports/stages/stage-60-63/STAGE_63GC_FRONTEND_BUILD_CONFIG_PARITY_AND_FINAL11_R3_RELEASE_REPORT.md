# Stage 63G-C Vite 配置溯源、final11-r3 发布与 Ubuntu 验收

日期：2026-08-04

## 1. 结论

结论：**PASS**。服务器 `frontend.env` 的 Vite 配置已完成只读溯源，final11-r3 使用该配置重建并通过 artifact、manifest、SHA-256、migration 和 release 门禁；产品维护闭环、受控回滚、浏览器资源和临时 sudo 撤销均通过。

## 2. 版本与制品

- Stage 63D/E/F source：`14828f3dcbca1940ac101ca02a94290bb33ec73d`
- Stage 63G-B source：`a32fa86e1bb9560f408e2d8ac28c266b933964b7`
- final11-r3 artifact：`.release-artifacts/stage63def-product-maintenance-20260804T080344Z-final11-r3/`
- artifact SHA-256：`dcad46fc2d7f39e57c7c4041bb0e46694c2847c4f92cdfd4b265335da4419fe4`
- manifest source：`a32fa86e1bb9560f408e2d8ac28c266b933964b7`
- migration count：29
- 历史 `stage63def-product-maintenance-final`、`stage63g-final11-r2` 和 `stage63g-final11-r3` tag 未移动或重建。

## 3. Vite 配置溯源与一致性

服务器配置文件位于 `/etc/enterprise-knowledge-workbench/frontend.env`，仅读取键名、字节数和 SHA-256，未输出或保存值。配置包含 9 个 `VITE_*` 键，文件 SHA-256 为 `933e116a86552ae9060d90a6e1050da1ddc5afb6535cf490a0f3e4b412111e16`，secret scan 通过。

final11-r2 使用仓库 example 配置构建，和服务器配置在 `VITE_AUTH_PROVIDER`、`VITE_ENABLE_DEMO_DATA`、`VITE_ENABLE_RESET_BUTTON` 的值上不一致，因此被正确拒绝。final11-r3 以服务器配置作为唯一构建输入，manifest 中配置 SHA 与服务器一致，未修改服务器配置。

## 4. Ubuntu 发布与 migration

- 发布前备份：`/var/backups/enterprise-knowledge-workbench/stage63gc-pre-release/20260804T080512Z`；数据库 dump、uploads archive 和 checksums 可读并已验证。
- server-side artifact SHA、manifest、source commit、29 migration 和 bootstrap 文件验证：PASS。
- reconciliation dry-run/idempotence：PASS；未执行 migration down/reset/db push/seed。
- final11-r3 current：`/opt/enterprise-knowledge-workbench/releases/stage63def-product-maintenance-20260804T080344Z-final11-r3`
- `_prisma_migrations`：30 行，其中 29 条 SUCCESS、1 条 ROLLED_BACK 历史记录；migration 状态 up to date。
- backend、PostgreSQL、Nginx active；direct health、readiness、frontend 均 HTTP 200；`nginx -t` PASS。

## 5. 产品真实验收

使用真实 Ubuntu API 和 PostgreSQL 数据，开发身份为 `dev-system-admin`：

- 产品分类总数：IaaS 3、PaaS 1、SaaS 1；总产品 5。
- 搜索 `BCC`：列表 1，IaaS 分类总数保持 3。
- 通过真实 UI 创建 `Stage63GC R3验收产品`，响应返回真实 UUID `35879c36-953b-47e0-be0a-6bd9ee75417e`，保存后自动选中；使用既有一级属性 `云计算-企服`。
- 空表单点击保存显示表单级提示“请完善以下必填信息后再保存。”、产品名称和一级属性字段错误，焦点定位产品名称；无无效创建请求。
- `dev-no-permission` 访问产品 API 返回 403。
- `product:create` 成功审计记录存在；测试产品只通过 DELETE version=1 安全软删除，基线恢复为 5 个产品和 3/1/1 分类。

## 6. 受控回滚与最终验证

已完成 final11-r3 → final10 → final11-r3。两次切换均通过 trusted release 脚本、health/readiness 检查，数据库未回滚或写入业务数据。最终 current、backend process cwd 均指向 final11-r3，上传与 Office cache 未修改。

浏览器强制刷新后页面引用：`assets/index-B6maZ942.js`、`assets/index-CoCclSRP.css`；页面显示 IaaS 3 产品，资源响应 HTTP 200，Console 无新增错误。

## 7. 临时 sudo 安全收尾

临时授权由用户人工创建，并由 systemd timer 设置自动过期；未读取或保存 sudo 密码、私钥或敏感 env。所有需要 root 的发布、回滚、Nginx/systemd、数据库和备份检查完成后，已删除 `/etc/sudoers.d/90-workbench-stage63gc-temporary`：

- `temporary_sudoers_removed=PASS`
- `temporary_sudo_revoked=PASS`
- 未保留任何无密码 sudo 授权。

撤权后的普通 SSH 检查仍确认 current final11-r3、health/readiness/frontend 200。

## 8. 未修改范围与交接

未修改 Prisma schema、migration 文件、数据库结构、uploads、cache、Ubuntu frontend.env 或历史 tag；未开始知识库集成。artifact 中错误的早期 r3 构建（source 为 blocked evidence commit）未部署。

本报告为 evidence-only 交接文档；源码提交和 tag 保持不变。
