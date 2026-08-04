# Stage 63F 添加产品表单必填校验与错误反馈报告

日期：2026-08-03

## 1. 结论

结论：**PASS**。

空表单点击“保存并选中产品”后，现在会显示表单级和字段级错误，聚焦第一个无效字段，并在用户逐项修复时立即清除对应错误。无效表单不进入 Product Create API；有效表单仍复用 Stage 63E 的真实保存、single-flight、刷新和自动选中链路。

## 2. 问题与根因

原 `validateProductForm()` 只返回单个错误字符串，controller 校验失败后直接 `return`。`ProductPicker` 没有 submitted/touched 状态、字段错误结构、错误描述关联或首错聚焦，因此用户看到的是“按钮无反应”。

## 3. 真实必填契约

前端校验、`CreateProductDto`、全局 `ValidationPipe` 和 Product 数据库模型统一后，真正必填字段为：

- 产品名称：trim 后非空，最长 120 字符。
- IPS 大类：`iaas` / `paas` / `saas`。当前表单默认为 IaaS，因此空提交不误报 IPS。
- 一级属性：trim 后非空，最长 64 字符，禁止 HTML 分隔符和控制字符。

状态默认为 `active`；负责人、二级标签和产品描述继续为选填。本阶段没有改变后端 DTO 或数据库约束。

## 4. 必填标识、错误与可访问性

三个必填标签使用统一、克制的 `requiredIndicator` 星号。第一次打开弹窗不显示错误；首次无效提交后显示：

- 表单级：`请完善以下必填信息后再保存。`
- 产品名称：`请输入产品名称`
- 一级属性：`请选择或新增一级属性`

错误控件设置 `aria-invalid="true"`，并通过 `aria-describedby` 关联稳定错误 ID；表单级提示使用 `role="alert"` 和 `aria-live="assertive"`。提交后按 DOM 顺序聚焦并滚动到第一个无效控件。focus-visible 保留清晰外框。

用户修改后基于当前表单立即重算错误；切换 IPS 清空一级属性后，已提交表单会重新显示属性错误。新增属性自动选中后错误立即消失。关闭或重新打开弹窗会同时清理本地 submitted 状态和父级后端错误。

## 5. 后端错误映射

400 `VALIDATION_ERROR` 的 `details.field` 会映射到产品名称、IPS 或一级属性。409 如明确指向名称冲突，显示“已存在同名产品，请使用其他名称”；其他冲突使用表单级提示。未识别错误统一转换为安全的保存失败文案，不向 UI 暴露 Prisma、SQL、堆栈、内部路径或环境变量。

## 6. 真实浏览器与 PostgreSQL 验收

本地验收基线为 6 个有效产品，IaaS/PaaS/SaaS 为 4/1/1。这是验收开始时的真实本地数据，本阶段没有修改其他用户产品。

空提交后，表单级提示和两个字段错误均可见，焦点位于产品名称；填写名称后名称错误消失，再次提交仅保留一级属性错误，焦点位于属性选择框。数据库产品数仍为 6，且没有 Stage 63F 产品或创建审计，证明无效表单进入 Product Create 的次数为 0。

有效表单创建：

- 产品：`STAGE63F-产品-1785746189003`
- 一级属性：`STAGE63F-一级属性-1785746189003`
- 真实 UUID：`f29bec06-4822-47f0-9f3a-0900e01a05df`

仅生成 1 个同名产品和 1 条 `product:create` 审计，证明有效表单的创建请求为 1 次。弹窗关闭后产品自动选中，刷新后产品、IaaS 归属、一级属性、负责人和标签均保留；IaaS 临时从 4 增加至 5。Console 无错误，没有非预期 400/500。

验收产品已通过现有 Product DELETE 软删除接口清理，HTTP 204。清理后有效产品恢复为 6，IaaS/PaaS/SaaS 恢复为 4/1/1；没有执行物理 SQL 删除。

## 7. 自动化与回归门禁

- 产品表单、controller、repository 和 Stage 63D 定向回归：28/28 通过。
- 前端完整测试：183/183 通过。
- 前端 production build：通过。
- 后端 unit：448/448 通过。
- Product API E2E：5/5 通过。
- 后端 typecheck、build、lint：通过。
- Prisma schema validate 和 client generate：通过。
- Prisma migration status：29 migrations，database schema up to date。
- `git diff --check`：通过。

覆盖初始不显错、空提交、默认 IPS、名称/属性逐项修复、首错聚焦、ARIA 关联、关闭重开清理、400/409 安全映射、无效 0 次创建、有效 1 次创建，single-flight、真实 UUID 自动选中、属性扩展和 Stage 63D 分类数量回归。

## 8. 修改文件与范围

Stage 63F 修改：

- `src/components/maintenance/ProductPicker.jsx`
- `src/components/maintenance/ProductPicker.test.js`
- `src/hooks/useMaintenanceController.js`
- `src/hooks/useMaintenanceController.test.js`
- `src/pages/MaintenancePage.jsx`
- `src/utils/productCreationUtils.js`
- `src/utils/productCreationUtils.test.js`
- `src/styles.css`
- 本报告

本阶段没有修改后端、Prisma schema 或 Stage 63E migration，没有新增 migration。当前工作树继续包含已批准、未提交的 Stage 63D + 63E 差异，Stage 63F 只叠加上述校验反馈文件。

未连接 Ubuntu，未修改 final10-r1，未创建 artifact、release、final11、commit、tag 或 push。
