# Stage 61A 上传后加入知识包流程与文件资产入口精简报告

## 1. 结论

**PASS**

本阶段的前端交互修改、自动化测试和真实 API 页面验收已完成。用户已完成人工验收并确认 Stage 61A 通过。本报告仅记录“用户人工验收通过”，不补写未采集的 HTTP 状态、数据库数量或浏览器日志细节。

本阶段没有连接或修改 Ubuntu，没有执行 release、rollback、数据库 migration、reset、db push、seed、破坏性 SQL、Git commit 或 Git push，也没有开始 Stage 61B。

## 2. 问题与目标

原“添加已有文件”弹窗把“添加到知识包”放在底部，把“暂不加入”放在右上角；上传后用户必须滚动确认。右上角还提供了难以理解的“新建文件资产”入口，与正式“上传新文件”流程重复。

目标是把两个后续动作集中到弹窗右上角，并从当前前端维护流程移除 metadata-only FileAsset 的手工创建入口，同时保持真实上传、已有文件关联、版本、预览、下载和 Stage 60F 文件身份语义不变。

## 3. 交互变化

### 原逻辑

- 右上角同时出现“新建文件资产”和“暂不加入”。
- “添加到知识包”位于弹窗底部。
- 上传完成后虽然自动选中 FileAsset，但确认动作仍需要滚动到底部。

### 新逻辑

右上角操作区固定为：

```text
暂不加入 | 添加到知识包
```

- “暂不加入”为次要按钮并位于左侧。
- “添加到知识包”为蓝色主要按钮并位于最右侧。
- 未选择文件时主要按钮 disabled。
- 选择未关联 FileAsset 后主要按钮可用。
- 上传完成后，刚创建的 FileAsset 继续自动选中；列表刷新期间该资产仍可立即确认。
- 提交期间按钮显示“添加中…”并锁定，controller 以 loading guard 防止重复 POST。
- 成功后关闭弹窗、刷新知识包详情并清理选择状态。
- 失败或异常时保留选择项和待绑定资产，允许重试。
- “暂不加入”只关闭弹窗，不调用 PackageFile 删除、FileAsset 删除或 FileVersion 删除。
- 已关联 FileAsset 继续显示“已关联”并 disabled，防止重复关系。
- 弹窗底部仅保留分页按钮，不再重复显示确认操作。

## 4. “新建文件资产”入口处理

已从资料维护前端移除：

- `FileAssetSelectorModal` 中的“新建文件资产”按钮。
- `FileAssetCreateModal` 组件及其专属测试。
- controller 中 metadata-only 创建表单状态、打开/关闭处理、字段处理、校验、提交和无用提示。
- `MaintenancePage`、`MaintenanceEditor`、`PackageFileEditor` 中只服务于该入口的 props 和回调。
- 该弹窗专属 CSS。

保留 `FileAsset`、`FileVersion`、`PackageFile` 数据模型及后端 `createFileAsset` 接口，因为它们仍被正常上传、版本管理、文件关联、预览、下载和既有 repository/API 测试使用。正常上传仍通过 `initializeUpload -> uploadFileContent -> completeFileUpload` 自动创建真实 FileAsset/FileVersion，不再暴露手工空资产入口。

## 5. 修改文件

- `src/components/maintenance/FileAssetSelectorModal.jsx`
- `src/components/maintenance/FileAssetSelectorModal.test.js`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/PackageFileEditor.test.js`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/hooks/useMaintenanceController.js`
- `src/hooks/useMaintenanceController.test.js`
- `src/pages/MaintenancePage.jsx`
- `src/styles.css`
- 删除 `src/components/maintenance/FileAssetCreateModal.jsx`
- 删除 `src/components/maintenance/FileAssetCreateModal.test.js`
- 新增本报告及 `docs/REPORT_INDEX.md` 索引项

未修改后端 controller、service、repository、Prisma schema 或 migration。依据是本次只改变前端入口、布局和既有绑定状态；PackageFile 创建 API、FileAsset 查询 API 和上传 API 契约均未变化。

## 6. 自动化验证

实际执行结果：

| 验证 | 结果 |
| --- | --- |
| FileAsset selector、PackageFile editor、上传 modal、maintenance controller 定向测试 | 26/26 PASS |
| 全部前端测试 `pnpm test` | 152/152 PASS |
| 前端构建 `pnpm build` | PASS |
| `git diff --check` | PASS |
| 后端测试/E2E | 未执行；本次未修改后端 |
| 数据库 migration/reset/db push/seed | 未执行 |

新增/更新测试覆盖右上角按钮、底部无重复操作、空选择 disabled、选择后 enabled、单次 PackageFile 提交、已关联禁用、上传自动选中、暂不加入非破坏性、失败重试、正常上传入口和 Stage 60F 文件身份展示。

## 7. 真实 API 与浏览器验收

验收地址：`http://localhost:5173/`；本地 backend `http://localhost:3000` health/readiness 均为 HTTP 200。

已在 API 模式打开真实测试知识包 `STAGE60B-ACCEPTANCE-20260728T073241Z`，其已有 PackageFile 未被修改：

- 空选择时，“添加到知识包” disabled。
- 选择未关联 FileAsset `Dumate比对.xlsx` 后，“添加到知识包” enabled。
- 既有关联的 `截屏2026-07-20 14.20.43.png / stage38_upload_test_v2.pdf` 显示“已关联”且 disabled。
- 右上角只显示“暂不加入”和“添加到知识包”，顺序正确。
- 底部只显示“上一页 / 页码 / 下一页”。
- 弹窗无横向溢出，右上角操作区可见且位于标题区域。
- 点击“暂不加入”关闭弹窗；修复后的重复验收没有新增 Console error。
- 本次没有点击“添加到知识包”，没有创建第二条关系。

修复前曾发现并修正一个真实错误：移除 metadata-only 状态后关闭处理仍残留 `setFileAssetCreateOpen`，导致取消时 ReferenceError。删除残留调用后，重新测试和构建均通过；浏览器新增日志为 0。

## 8. PackageFile 关系验证边界

用户已完成人工验收并确认以下 Stage 61A 流程通过：上传后自动选中、右上角“暂不加入 / 添加到知识包”操作、关系加入、暂不加入后资产保留、已关联文件禁用及重复添加保护。具体 HTTP 状态、数据库数量和浏览器日志未由用户提供，本报告不虚构这些数值或日志内容。

## 9. 未修改事项与风险

- 未处理 Office 文件预览。
- 未修改搜索字段、文件身份映射、预览、下载、版本入口或 Stage 60F 语义。
- 未修改任何现有业务数据。
- 后端 metadata-only 创建接口仍保留，仍可能被其他内部流程或测试直接调用；只是当前资料维护 UI 不再暴露它。
- 真实上传写入流程和本地 PostgreSQL PackageFile 计数对比仍需要人工测试数据和安全清理策略。

## 10. 下一步建议

Stage 61A 已通过。后续工作应单独进入 Stage 61B 的文件资产安全删除与同名上传冲突处理；本报告不把 Stage 61B 的工作宣称为已开始或已完成。
