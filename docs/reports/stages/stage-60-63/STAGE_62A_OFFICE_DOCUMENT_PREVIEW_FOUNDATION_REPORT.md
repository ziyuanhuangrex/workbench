# Stage 62A：Office 文档安全预览基础与本地闭环报告

## 1. 问题与范围

**结论：PASS WITH LIMITATIONS。**

本阶段在 Mac 本地为 `docx`、`xlsx`、`pptx` 增加受认证的 Office -> PDF 在线预览能力。PDF、图片、下载、版本管理、Stage 60F 文件身份和 Stage 61 文件管理流程保持原语义。未连接 Ubuntu，未构建或发布 release，未开始 Stage 62B。

保留限制：真实 API、PostgreSQL、LibreOffice 转换和浏览器页面按钮均已通过；浏览器控制环境因安全策略拒绝打开 Blob/PDF 新标签页，因此没有把“浏览器内 PDF 实际显示”或 Console 原始日志写成已验证。

## 2. 为什么浏览器不能直接预览 Office

浏览器没有跨平台一致的 OOXML 原生渲染能力。只增加按钮会把 `docx/xlsx/pptx` 原文件交给浏览器，结果通常是下载或依赖客户端 Office，无法形成受控在线预览。正确链路是解析目标 FileVersion，在后端将其转换为 PDF，再通过既有认证预览接口以内联 PDF 返回。

## 3. 方案选择及为什么不使用公网 viewer

采用本地 LibreOffice headless 转换，不使用 Google Docs Viewer、Microsoft Office Online Viewer 或其他公网服务。公网 viewer 会把内部文件或可访问 URL 交给第三方，破坏内网数据边界、身份认证和访问审计，也无法保证离线内网可用。

## 4. 现有预览/下载链路审计

- 当前预览和历史版本预览是独立接口，均由后端解析 FileAsset/FileVersion。
- PDF 与图片原来直接返回可内联内容，Office 原来只显示下载。
- 下载接口返回当前或指定历史 FileVersion 的原始文件。
- FileAsset 或 FileVersion 软删除后，访问仓储不会返回可预览对象。
- PREVIEW 与 DOWNLOAD 使用 `FileAccessLog.action` 区分，并关联准确的 FileAsset ID 和 FileVersion ID。

Office 支持被接入既有预览 service，没有增加意义重复的 controller 路由。

## 5. LibreOffice 检测结果

本地受控 wrapper：

`/Users/huangziyuan/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/override/soffice`

实际版本为 `LibreOfficeDev 26.8.0.0.alpha0`。macOS 标准 `/Applications/LibreOffice.app/Contents/MacOS/soffice` 不存在，未下载、安装或修改系统 PATH。

使用安全参数对三份 Stage 62A fixture 真实转换成功：

| 文件 | 原文件大小 | PDF 大小 | 结果 |
| --- | ---: | ---: | --- |
| STAGE62A-PREVIEW.docx | 36,660 B | 17,940 B | PDF 1.7，1 页 |
| STAGE62A-PREVIEW.xlsx | 4,871 B | 14,452 B | PDF 1.7，1 页 |
| STAGE62A-PREVIEW.pptx | 28,285 B | 24,523 B | PDF 1.7，1 页 |

LibreOffice 输出 Fontconfig cache 不可写警告，但退出码为 0，三份 PDF 均可读取且签名有效。这是本地运行环境警告，不是转换失败。

## 6. 转换器架构

`OfficePreviewConverter` 只接受精确匹配的 OOXML MIME/extension 组合。它通过现有 LocalStorageAdapter 读取受边界校验的对象流，复制到随机内部源文件名，创建隔离的工作目录、输出目录和 LibreOffice UserInstallation，再调用独立 process runner。

runner 使用 `spawn(executable, args, { shell: false })`；命令参数不拼接 shell 字符串，`originalFilename` 不进入实际路径或命令结构。输出必须是普通、非符号链接、非空、未超限且以 `%PDF-` 开头的文件。

## 7. 文件身份与缓存键

当前预览继续使用当前有效 FileVersion；历史接口只使用 URL 指定的 FileVersion。转换完成后会重新解析目标：当前入口确认当前版本没有切换，历史入口确认指定版本仍有效。

缓存键包含 FileVersion ID、checksum 或版本身份、大小、源对象 mtime 和 converter schema version。它不使用 FileAsset.name、PackageFile.displayName 或文件名作为唯一身份，因此新版本、历史版本、同名 FileAsset 和不同内容不会串缓存。

## 8. 路径和命令执行安全

- converter 路径只能来自受控配置且必须是绝对路径。
- source 只能由 storageKey 经 LocalStorageAdapter 打开，controller 不接受本地路径。
- temp/cache 根目录独立于 uploads、release 和 backup；cache 根 mode 为 0700。
- 内部源文件名固定为服务端生成的 `source.<extension>`，不使用用户文件名建目录。
- 输出路径由 SHA-256 cache key 生成，并检查仍位于批准根目录。
- 源对象转换前后校验 size/mtime；缓存和输出拒绝符号链接与目录。
- 缓存目录已加入 `.gitignore`，不进入 Git 或 release artifact。

## 9. 超时、并发和清理

同一请求身份使用 single-flight Map 合并并发转换；锁在异步 storage/cache preflight 前建立，实际并发测试只启动一次转换。runner 设置超时，先 SIGTERM、必要时 SIGKILL，并等待 child close，避免返回僵尸或半成品。

非零退出、超时、无输出、空输出、超限、无效 PDF 和源变化均映射为安全业务错误。一次性工作目录在 `finally` 中清理；原 FileVersion 和 uploads 不被修改或删除。

## 10. API 契约

复用：

- `GET /api/v1/file-assets/:id/preview`
- `GET /api/v1/file-assets/:id/versions/:versionId/preview`

Office 成功响应为 HTTP 200、`Content-Type: application/pdf`、`Content-Disposition: inline`。下载接口继续返回原始 Office MIME 和 attachment disposition。新增安全错误码覆盖 converter 未配置、源文件过大、超时、转换失败、无效输出和源变化，不返回 storageKey、绝对路径、child_process 或 Prisma 原始错误。

## 11. 权限和访问日志

Office 预览复用现有身份认证、文件读取权限和软删除检查。转换成功、缓存命中和失败均写 PREVIEW 结果；原文件下载写 DOWNLOAD。日志只记录 actor、FileAsset/FileVersion、requestId、结果与安全 failure code，不记录正文、token 或内部路径。

真实验收中三个已关联资产各产生 1 次 DOWNLOAD；PREVIEW 分别为 DOCX 4 次、XLSX 1 次、PPTX 1 次。独立同名 DOCX 资产产生 1 次 PREVIEW，证明日志按资产隔离。

## 12. 前端交互

- `docx/xlsx/pptx` 文件卡片显示与“下载”并列的“预览”。
- preview key 包含 FileVersion ID；当前版本切换后不会沿用旧 pending 状态或 URL。
- ref-backed Set 防止 React 状态尚未刷新时重复点击。
- 处理中显示“预览中...”。
- 失败提示固定为“该文件暂时无法在线预览，请下载后查看。”，下载操作仍保留。
- PDF、图片原有预览与 Stage 61 管理布局未重构。

## 13. 修改文件

后端配置与模板：

- `.gitignore`
- `backend/.env.example`
- `deploy/env/backend.demo.env.example`
- `deploy/env/backend.production.env.example`
- `backend/src/config/configuration.ts`
- `backend/src/config/app-config.service.ts`
- `backend/src/config/config-validation.ts`
- `backend/src/config/config-validation.spec.ts`
- `backend/src/config/office-preview/office-preview.config.ts`
- `backend/src/common/constants/error-codes.ts`

后端转换与访问：

- `backend/src/modules/file-asset/office-preview/office-preview.types.ts`
- `backend/src/modules/file-asset/office-preview/office-preview.types.spec.ts`
- `backend/src/modules/file-asset/office-preview/office-preview-process.runner.ts`
- `backend/src/modules/file-asset/office-preview/office-preview-process.runner.spec.ts`
- `backend/src/modules/file-asset/office-preview/office-preview.converter.ts`
- `backend/src/modules/file-asset/office-preview/office-preview.converter.spec.ts`
- `backend/src/modules/file-asset/file-asset-access.service.ts`
- `backend/src/modules/file-asset/file-asset-access.service.spec.ts`
- `backend/src/modules/file-asset/file-asset.module.ts`
- `backend/test/file-asset-preview.e2e-spec.ts`

前端：

- `src/utils/documentViewUtils.js`
- `src/utils/documentViewUtils.test.js`
- `src/hooks/useMaintenanceController.js`
- `src/hooks/useMaintenanceController.test.js`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/components/maintenance/PackageFileEditor.test.js`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/components/result/ResultPanel.jsx`
- `src/components/result/ResultPanel.test.js`
- `src/pages/MaintenancePage.jsx`
- `src/pages/WorkbenchPage.jsx`
- `src/main.jsx`
- `src/main.test.js`

## 14. Migration 情况

未修改 Prisma schema，未新增 migration，未执行 migrate、reset、db push、seed 或破坏性 SQL。派生 PDF 仅使用文件系统缓存，不创建 FileAsset、FileVersion 或 PackageFile。

## 15. 自动化测试

全部通过：

- 前端定向：39/39。
- 前端完整：166/166。
- 前端生产 build：PASS（118 modules transformed）。
- 后端定向（storage/config/converter/access）：57/57。
- Office preview API E2E：2/2。
- 后端完整 unit：49 suites / 446 tests。
- 后端完整 E2E：24 suites / 94 tests。
- backend typecheck、build、lint：PASS。
- `git diff --check`：PASS。

最初使用 `pnpm test -- --runInBand` 时 Jest 将额外参数解释为测试名 pattern，未发现测试；改为直接调用正确 Jest 配置后取得上述真实通过结果。这是命令调用修正，不是产品测试失败。

## 16. 真实本地转换验收或环境阻塞

隔离环境：后端 `127.0.0.1:3001`，前端 `127.0.0.1:5175`，复用本地 PostgreSQL，独立 cache `/private/tmp/stage62a-preview-cache.y4IIG6`。既有 `3000/5173/5174` 进程未停止。

专用知识包：`stage62a_20260730031235` / `faade560-cac7-439e-b1ce-dce5dadcba43`。

- 三份指定 Office 文件真实上传并创建 3 条 PackageFile。
- 三个当前预览均为 HTTP 200、inline PDF，大小分别为 17,940 / 14,452 / 24,523 B。
- 三个下载均为原 Office MIME 和 attachment，大小与原文件一致。
- 第二次 DOCX 预览后 cache inventory 和 mtime 均未变化，确认命中缓存。
- DOCX 替换保持 FileAsset `d2adf4c7-66d0-42a2-bcc5-af656401316b`，新增 v2；v1 保留且历史预览仍返回旧内容，当前/历史 PDF bytes 不同。
- 显式创建的另一个同名 DOCX FileAsset `3b009c14-81ef-4b47-830f-ca13bc72bfa7` 得到独立预览，最终 cache PDF 共 5 份。
- 真实请求未出现非预期 400/500。

数据库前后：KnowledgePackage 10 -> 11，FileAsset 23 -> 27，FileVersion 29 -> 34，PackageFile 18 -> 21，FileAccessLog 25 -> 35。增量完全对应 1 个测试包、3 个已关联资产、1 个同名隔离资产、1 个替换版本、3 条关系和 10 条访问日志。测试数据按要求保留。

真实浏览器确认：专用知识包显示 3 个文件；当前 DOCX、XLSX、PPTX 均显示实际 FileVersion 文件名，且每张卡片同时有“预览/下载”。点击 DOCX 预览真实触发后端 HTTP 200；浏览器控制安全策略阻止打开 Blob/PDF 新标签页，前端随后显示准确下载降级提示。未绕过该策略，未采集 Console 原始日志，因此浏览器内 PDF 展示和 Console 结论保留为限制。

## 17. 未修改 Ubuntu 的证明

本阶段所有运行地址均为 `127.0.0.1`，未执行 SSH/scp、apt、systemd、Nginx、Ubuntu env、migration deploy、release、current 切换或服务器测试数据操作。Ubuntu `final7-r1` 未被本阶段访问或修改。

## 18. 已知风险

- 本地验证使用 LibreOfficeDev alpha wrapper；Stage 62B 必须在 Ubuntu 固定并审计正式 LibreOffice 版本。
- Fontconfig writable-cache 警告需在 Stage 62B 通过专用运行身份和可写 cache/home 边界消除。
- 当前 cache 为单机文件系统缓存；多实例部署需要共享缓存或允许每实例独立重复转换。
- 转换 Office 文件仍属于高风险解析操作；生产阶段需要 systemd hardening、资源限制和独立运行身份。
- 浏览器自动化未完成 PDF 新标签页可视验收，也没有 Console 原始日志证据。

## 19. 结论

**PASS WITH LIMITATIONS**

实现、真实转换、API、PostgreSQL、缓存、版本隔离、同名隔离、下载与访问日志均通过。限制仅针对当前浏览器控制环境无法打开 Blob/PDF 新标签页和未采集 Console，不影响已经取得的后端真实转换证据，但在进入生产发布前必须补完浏览器可视验收。

## 20. Stage 62B 前置条件

Stage 62B 需独立批准后再开始，至少包括：Ubuntu LibreOffice 版本与供应链审计、专用低权限转换身份、systemd sandbox/resource limits、持久 preview cache 路径与权限、Fontconfig/UserInstallation 可写边界、容量与清理策略、备份边界确认、新标准 artifact、Ubuntu 发布/回滚，以及真实浏览器 PDF 展示与 Console 验收。
