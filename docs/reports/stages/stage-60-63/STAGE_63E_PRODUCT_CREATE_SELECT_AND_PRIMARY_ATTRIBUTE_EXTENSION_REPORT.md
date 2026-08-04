# Stage 63E 产品创建、自动选中与一级属性扩展报告

日期：2026-08-03

## 1. 结论

结论：**PASS**。

“保存并选中产品”现已通过真实 `POST /api/v1/products` 写入本地 PostgreSQL，使用 API 返回的 UUID 刷新产品集合、切换 IPS、自动选中新产品并关闭弹窗。一级属性保留已有选项，同时支持显式新增；新增值随产品持久化，刷新后仍可选择。

## 2. 问题复现与根因

1. API 模式的 `apiProductRepository.create()` 原为“未配置”占位返回，按钮没有调用真实产品 API，因此产品根本未保存，也不可能自动选中。
2. `ProductPicker` 使用固定的 `productAttributeOptions` 数组，真实产品的 `category` 没有反向聚合成选项，用户无法扩展。
3. 原 Product 表只保存 `category`，IaaS/PaaS/SaaS 由前端按分类文字猜测；任意新属性无法稳定恢复 IPS 归属。表单已有 owner/tags，也没有后端字段。

## 3. 产品创建和状态链路

修复后的顺序为：前端校验 -> 单飞锁和保存态 -> API repository 映射 DTO -> 受 `product:create` 权限保护的 Product Create API -> PostgreSQL 返回真实 UUID -> 重新读取完整产品分页（失败时按真实 UUID 安全合并）-> 更新产品集合 -> 设置知识包草稿的 `ipsId/productId` -> 将搜索词定位到新产品 -> 关闭弹窗。

失败时弹窗保持打开、保留表单并显示真实错误；创建完成前不会关闭或插入临时产品。`productCreatePendingRef` 阻止快速双击重复提交。

## 4. 一级属性模型与持久化

一级属性继续使用 `Product.category` 字符串，不新增独立字典实体。选项从同一 IPS 下有效产品的真实 category 动态聚合，trim、内部空白归一化并按大小写不敏感方式复用等价项。

为使任意新 category 刷新后仍归属正确 IPS，新增 additive Product 字段：

- `ipsId VARCHAR(16)`：稳定保存 iaas/paas/saas。
- `owner VARCHAR(120)`：保存负责人。
- `tags TEXT[]`：保存二级标签。

迁移 `20260803090000_add_product_ips_and_metadata` 只新增字段和索引，并按 Stage 63D 原映射规则回填既有产品；未修改历史 migration，未使用 db push、reset、migrate dev 或 seed。

属性按 IPS 隔离。切换产品表单 IPS 时清空当前一级属性，避免跨分类误用。空值、超过 64 字符、HTML 分隔符和控制字符会被前后端拒绝。

## 5. 权限与审计

- `ProductController.create` 继续以 `product:create` 作为后端最终权限边界。
- `dev-system-admin` 创建成功。
- `dev-knowledge-user` 创建请求返回 403 `FORBIDDEN / Insufficient permissions`。
- 创建成功写入一条 `product:create` / `product` / `success` 操作日志，记录真实资源 ID、code、ipsId 和 category，不记录敏感数据。

## 6. 真实 PostgreSQL 与浏览器验收

本地 migration deploy 成功，数据库 migration 数量由 28 增为 29。

浏览器测试数据：

- IPS：IaaS
- 一级属性：`STAGE63E-一级属性-1785744000`
- 产品：`STAGE63E-产品-1785744000`
- 二级标签：`STAGE63E-标签`

验收结果：新增属性确认后自动选中；保存后弹窗关闭，新产品卡片处于选中状态；IaaS 从 3 增为 4，PaaS/SaaS 保持 1/1；刷新后产品、IPS、属性、负责人和标签仍存在，一级属性仍可选择；Console 无新增错误。

![Stage 63E 保存并自动选中验收](./assets/stage63e-product-create-selected-local.png)

测试数据通过现有 Product DELETE 软删除接口清理。清理后活跃产品为 5，IaaS/PaaS/SaaS 恢复 3/1/1；没有执行物理 SQL 删除。

## 7. 自动化测试

- 前端完整测试：178 项通过。
- 前端 production build：通过。
- 后端 unit：全部通过。
- Product API E2E：5 项通过。
- 后端 typecheck、build、lint：通过。
- Prisma schema validate / client generate：通过。
- `git diff --check`：通过。

覆盖创建 DTO、真实返回 ID、分页刷新、安全合并、分类数量、IPS 隔离、属性聚合与复用、空/超长/异常属性、双击单飞、失败保留、权限和审计；Stage 63D 数量去重及搜索测试继续通过。

## 8. 修改范围

修改集中在 Product schema/additive migration、Product DTO/service/controller/audit、API product repository、维护页 ProductPicker/controller、产品 API 映射、相关样式和测试。Stage 63D 已批准 diff 保持未提交，并继续作为本阶段基础。

未修改知识包文件管理、Office preview、操作日志页面 UI、Stage 63C 文档结构、systemd、Nginx、release 脚本、Ubuntu final10-r1 或历史 tag。未连接 Ubuntu、未创建 artifact、release、tag、commit、push 或 final11。

## 9. Git diff 摘要

当前工作树包含相互连续但尚未提交的 Stage 63D 与 Stage 63E diff。Stage 63E 新增真实产品创建链路、可扩展一级属性、向后兼容 migration、权限审计、测试、报告和截图；等待用户人工验收后再按后续指令统一提交与发布。
