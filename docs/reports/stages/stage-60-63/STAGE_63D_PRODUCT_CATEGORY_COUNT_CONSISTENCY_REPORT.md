# Stage 63D 产品维度分类数量一致性修复报告

日期：2026-08-03

## 1. 结论

结论：**PASS WITH LIMITATIONS**。

产品维度分类卡片现在与产品列表使用同一份有效产品集合，真实数据显示 IaaS 3 个、PaaS 1 个、SaaS 1 个。文本搜索只改变“当前显示”数量，不改变分类总数。未连接 Ubuntu、未创建 release、未提交或推送本阶段改动。

## 2. 问题与根因

原实现通过 `countIpsProducts(ips)` 读取 `ips.children[].products`。API 模式的 IaaS/PaaS/SaaS 字典是平面项，没有 `children`，因此分类卡片落到默认的 0；下方列表则来自产品 API 的另一份集合。

## 3. 数据来源与统一口径

- `maintenanceApiService.getMaintenanceDictionaries()` 读取 `/products`，依据响应中的 `pagination.totalPages` 继续读取所有页面，不以当前页长度充当总数。
- API 产品由 `mapProduct` 映射真实产品 ID、分类、启用状态和删除状态；分类映射为 `iaas`、`paas`、`saas`。
- `uniqueSelectableProducts` 按稳定 `product.id` 去重，并排除 `deletedAt`、`isEnabled === false` 以及 archived/disabled/deleted/inactive 状态。
- 分类卡片使用全量有效集合 `allProducts`。结果列表使用同一过滤后的集合，再叠加当前分类和文本搜索。
- 加载或错误状态显示 `— 产品`；只有数据成功加载后才显示 0。

真实本地 API/PostgreSQL 验收结果：

| 分类 | 有效去重产品 | 产品 |
| --- | ---: | --- |
| IaaS | 3 | 基础云、GPU 云服务器、BCC |
| PaaS | 1 | 千帆大模型平台 |
| SaaS | 1 | 视觉质检 |

## 4. 搜索与切换行为

- 初始页面：分类卡片为 `3 / 1 / 1`，当前显示 5 个产品。
- 选择 IaaS 并搜索 `BCC`：IaaS 卡片仍为 3，当前显示 1 个，仅显示 BCC。
- 清空搜索：恢复 IaaS 的 3 个产品。
- 单独选择 PaaS：显示 1 个“千帆大模型平台”。
- 单独选择 SaaS：显示 1 个“视觉质检”。

## 5. 修改文件

- `src/components/product/ProductDimension.jsx`
- `src/components/product/productDimensionUtils.js`
- `src/components/product/ProductDimension.test.js`
- `src/services/maintenanceApiService.js`
- `src/services/maintenanceApiService.test.js`
- `src/main.jsx`
- `src/pages/WorkbenchPage.jsx`
- `docs/reports/stages/stage-60-63/assets/stage63d-product-category-counts-local.png`

## 6. 自动化与本地验收

- 前端完整测试：169 项通过。
- 前端 production build：通过。
- `git diff --check`：通过。
- 真实本地 PostgreSQL API：`/products` HTTP 200，5 个产品，分类结果 `IaaS=3|PaaS=1|SaaS=1`。
- 浏览器 localhost 验收：分类切换、搜索前后数量、产品选择均通过；无新增 Console 错误或非预期 400/500。

![Stage 63D 本地分类数量验收](./assets/stage63d-product-category-counts-local.png)

## 7. 范围证明与限制

本阶段未修改后端 API、Prisma schema、migration、数据库内容、上传文件、Office 预览、操作日志 UI、Stage 63C 文档结构或 Ubuntu final10-r1；未构建服务器 release、未创建 final11。分类映射仍由现有 API `category` 字段的既有命名约定推断，若后端未来引入新的分类命名，需要同步扩展映射规则。

## 8. Git diff 摘要

本阶段为独立未提交 diff；前置的 handover 标题修改已在独立提交 `c1dfe6a2a199fd63dfefa3e63c48f9a48969362c`，未计入 Stage 63D。本阶段最终结论：**PASS WITH LIMITATIONS**。
