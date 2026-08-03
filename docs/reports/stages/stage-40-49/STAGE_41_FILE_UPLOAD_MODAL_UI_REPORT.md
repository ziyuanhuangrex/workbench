# Stage 41 文件上传弹窗 UI 统一优化报告

## 1. Stage 目标

统一资料维护页“上传新文件”和“上传新版本”弹窗的企业工作台视觉、状态反馈、响应式与可访问性，同时保持现有真实上传和显式绑定流程不变。

## 2. 原始问题

原弹窗只有遮罩可见，内容近似直接铺在遮罩上；关闭、取消、上传按钮缺少统一样式，尺寸、滚动、状态和层级均不稳定，且 AI 助手存在覆盖风险。

## 3. 样式失效根因

`FileUploadModal.jsx` 使用 `modalBackdrop`、`modalPanel`、`modalHeader` 和 `modalActions`，但 `styles.css` 中没有这些选择器。项目已有正常弹窗使用的是 `productModalBackdrop`/`productModal` 或 `confirmDialogOverlay`/`confirmDialog`，因此上传弹窗的遮罩来自其他命中类，而白色卡片、头部和操作区样式没有命中。CSS 文件已由应用正常引入，未发现后续 CSS 因语法错误整体失效。原弹窗还嵌套在编辑器树内且没有 Portal，虽然 fixed 可显示，但更容易受父级层叠上下文影响。

## 4. 检查文件

定向检查了 FileUploadModal 及测试、直接父级 PackageFileEditor、MaintenanceEditor/MaintenancePage 透传、useMaintenanceController 上传状态、styles.css、FileAssetCreateModal、FileAssetSelectorModal、ConfirmDialog 和 AI 助手层级；仅查看当前 git 状态，未扫描或回滚无关内容。

## 5. 弹窗结构调整

改为专用 `fileUpload*` 样式命名，并使用 Portal 挂载到 `document.body`：Overlay → Dialog → Header → Context → 可滚动 Body → Status → Footer。Dialog 为白色卡片，具备边框、圆角、阴影、安全边距和视口最大高度；仅 Body 滚动，Footer 保持在底部视觉区域。

## 6. 上传新文件 UI

标题、说明和黄色提示卡明确说明真实上传将创建 FileAsset/初始 FileVersion，完成后仍需在选择器中显式绑定知识包，不误导为自动加入。

## 7. 上传新版本 UI

蓝色目标卡显示当前文件名，并在数据存在时显示当前版本、文件类型和更新时间；明确说明将创建新版本并自动设为当前版本。Controller 只补充这些展示字段，没有改变提交 payload 或 API。

## 8. 文件选择区域

保留原生 `input type=file` 和真实 File 对象；提供选择/重新选择按钮、文件名、大小、MIME 类型及未选择空状态。选择处理仍原样向 controller 传递 File，不实现拖拽或伪造文件选择。

## 9. 表单布局

显示名称和文件说明采用桌面双列，版本变更说明占整行；统一 label、选填提示、输入框、placeholder、focus 和 disabled 样式。窄屏自动切为单列。未暴露 storageKey、objectKey 或服务器路径。

## 10. 上传状态

统一覆盖待选择、待上传、初始化、上传中、完成确认、成功和失败状态。忙碌阶段禁用重复提交和关闭；失败展示 controller 提供的可理解错误并允许重试。没有添加虚假百分比或伪进度条。

## 11. 底部按钮

Footer 右侧提供统一的次要“取消”和主要“开始上传”按钮；未选择文件、初始化、上传和完成阶段正确禁用，忙碌时显示真实阶段文本。右上角改为带 aria-label、hover、focus 和 disabled 状态的 × 图标按钮。

## 12. z-index 和 AI 助手层级

AI 助手为 z-index 20，新上传 Overlay 使用 z-index 1100，高于既有 ConfirmDialog 1000，确保完整覆盖维护页面和 AI 助手。Portal 避免父级 stacking context 干扰。

## 13. 可访问性

保留 `role=dialog`、`aria-modal=true`，增加 aria-labelledby/aria-describedby。打开时焦点进入 Dialog，Tab/Shift+Tab 在弹窗内循环，Escape 在非忙碌状态关闭；关闭后尽量恢复触发元素焦点。打开期间锁定 body 滚动。遮罩点击沿用现有 Modal 规范，忙碌时不关闭。

## 14. 响应式处理

桌面宽度上限 680px，高度受动态视口约束；Body 独立滚动。760px 以下使用底部对齐的安全布局、单列表单/选择区、全宽按钮并保留 12px 屏幕边距。

## 15. 保留的业务逻辑

API 真实上传、localStorage 不伪造上传、新文件完成后显式绑定、新版本不打开绑定选择器、新版本列表刷新、连续上传和新版本设为 current 的 controller 流程均未改变。前端仍不提交 storageKey，失败不显示假成功；未修改权限、后端、Schema、migration 或 API 契约。

## 16. 修改文件

- `src/components/maintenance/FileUploadModal.jsx`
- `src/components/maintenance/FileUploadModal.test.js`
- `src/hooks/useMaintenanceController.js`（仅补充目标文件展示上下文）
- `src/styles.css`

## 17. 新增文件

- `src/components/maintenance/fileUploadModalModel.js`
- `docs/reports/stages/stage-40-49/STAGE_41_FILE_UPLOAD_MODAL_UI_REPORT.md`

## 18. 前端测试结果

定向测试：FileUploadModal、上传 controller 和 API 文件 repository 共 20/20 通过。完整 `pnpm test`：100/100 通过。新增行为测试覆盖模式、File 对象透传、未选/已选提交状态、忙碌禁用、失败重试、关闭/取消契约、敏感字段缺失，以及 API/localStorage 既有业务文案。

## 19. 前端构建结果

`pnpm run build` 通过，Vite 成功构建 112 个模块。

## 20. git diff 检查

`git diff --check` 通过。当前工作区仍包含 Stage 39/40 既有修改，本阶段未覆盖、回滚或恢复这些内容。

## 21. 人工视觉验收步骤

1. API 模式进入资料维护，打开“上传新文件”，核对居中白色卡片、显式绑定提示、未选择禁用和文件选择后启用。
2. 对已有文件打开“上传新版本”，核对目标文件卡、当前版本/类型（数据存在时）和变更说明。
3. 在桌面与窄屏验证单列切换、视口安全边距和长内容只滚动 Body。
4. 打开 AI 助手后再打开弹窗，确认遮罩和 Dialog 位于助手上方。
5. 验证 hover/focus、Tab 循环、Escape、遮罩点击、忙碌阶段不可关闭和焦点恢复。
6. 制造上传失败，核对真实错误、无敏感路径、可重新选择并重试。
7. 验证新文件完成后进入显式绑定；新版本完成后刷新版本列表且不打开绑定选择器。

## 22. 尚未执行的人工验证

Codex 沙箱启动 Vite 时因 `listen EPERM: operation not permitted 127.0.0.1:5173` 无法建立本地预览服务，因此桌面/窄屏视觉、AI 助手叠层和真实上传交互尚未进行浏览器人工验收，未声称视觉验收通过。

## 23. 已知限制

- 未实现拖拽、百分比进度、分片或断点续传。
- 目标文件当前版本、类型和更新时间只在直接父级数据提供对应字段时显示。
- 浏览器人工视觉和真实 API 上传验收仍待用户本机执行。

## 24. 是否建议进入 Stage 42

代码、行为测试、完整前端测试、构建和静态检查均通过；浏览器人工视觉验收尚未执行，是非阻塞验证项。完成本机视觉核对后可直接确认最终视觉效果，不需要扩大 Stage 41 范围。

**Stage 41条件通过，仍有非阻塞问题。**
