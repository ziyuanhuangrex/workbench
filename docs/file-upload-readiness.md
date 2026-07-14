# 企业级文件上传前端架构准备说明

审计日期：2026-07-14

## 当前检查结果

| 检查项 | 当前状态 | 说明 |
| --- | --- | --- |
| Base64 写入 localStorage | 未发现 | 当前只保存文件元数据。 |
| File 对象长期保存 | 未发现 | `File` 只用于读取名称、大小、类型和修改时间。 |
| 浏览器本地路径作为文件地址 | 未发现 | 不读取或保存本地路径。 |
| blob URL / object URL 持久化 | 未发现 | 没有使用 `URL.createObjectURL`，也不会保存 blob URL。 |
| 固定公开 URL 模拟真实文件 | 存在演示占位 | 默认数据使用 `#` 作为演示链接，不代表真实文件地址。 |
| 上传后只有文件名 | 已整改 | 文件模型已补齐 `fileAssetId`、`fileVersionId`、版本和上传状态字段。 |
| 覆盖旧文件无版本概念 | 已整改前端结构 | UI 文案改为“替换为新版本”，本地数据会维护版本字段和版本快照。 |
| 下载依赖本地 Blob 或假地址 | 未发现 Blob 依赖 | 没有真实地址时提示“仅登记元数据”。 |
| 预览依赖不可迁移本地 URL | 未发现 | 已预留 `previewStatus` 和 `previewUrl`。 |
| UI 直接操作 localStorage | 未发现 | 本地存储统一由 storage/repository 层处理。 |
| 页面直接决定权限/上传状态 | 已收敛 | 字段由 mapper/repository 默认补齐，页面只展示和提交表单数据。 |

## 统一文件领域模型

前端文件记录已预留以下字段：

- `fileAssetId`
- `fileVersionId`
- `fileName`
- `originalFilename`
- `displayName`
- `description`
- `materialTypeId`
- `mimeType`
- `extension`
- `fileSize`
- `fileHash`
- `versionNo`
- `uploadStatus`
- `previewStatus`
- `virusScanStatus`
- `downloadPermission`
- `createdAt`
- `updatedAt`
- `uploadedBy`
- `storageProvider`
- `objectKey`
- `previewUrl`
- `downloadUrl`

localStorage 演示模式不会要求这些字段都有真实值；缺失字段由 mapper 统一补默认值。

## 状态枚举预留

上传状态：

- `pending`
- `initializing`
- `uploading`
- `uploaded`
- `processing`
- `ready`
- `failed`
- `cancelled`

预览状态：

- `unavailable`
- `pending`
- `processing`
- `ready`
- `failed`

病毒扫描状态当前预留：

- `pending`
- `scanning`
- `clean`
- `infected`
- `failed`
- `skipped`

## Repository 能力预留

`FileRepository` 已预留：

- `listFiles`
- `getFileById`
- `createFileAsset`
- `updateFileAsset`
- `deleteFileAsset`
- `listFileVersions`
- `createFileVersion`
- `deleteFileVersion`
- `initializeUpload`
- `confirmUpload`
- `cancelUpload`
- `getPreviewUrl`
- `requestDownload`
- `addFileToKnowledgePackage`
- `removeFileFromKnowledgePackage`
- `reorderPackageFiles`

`KnowledgePackageRepository` 已明确区分：

- 添加文件到知识包
- 从知识包移除文件
- 包内文件排序
- 删除知识包

未来删除真实文件资产、删除文件版本应走 `FileRepository`，不要复用“从知识包移除文件”的方法。

## 未来直传对象存储流程建议

1. 前端调用 `initializeUpload`，提交文件名、大小、类型、hash、知识包 ID 等元数据。
2. 后端创建文件资产/版本记录，签发临时上传凭证或临时上传 URL。
3. 前端使用临时凭证直传对象存储。
4. 前端调用 `confirmUpload`。
5. 后端完成病毒扫描、预览生成、权限计算，并更新 `uploadStatus`、`previewStatus`、`virusScanStatus`。
6. 前端通过 `requestDownload` 或 `getPreviewUrl` 获取临时访问 URL。

## 安全说明

- 所有 `VITE_` 开头的环境变量都会打包暴露给浏览器。
- 不允许在 Vite 环境变量中保存对象存储 AccessKey、SecretKey、SSO 密钥或任何长期凭证。
- 浏览器端只能拿到后端签发的临时上传凭证、临时下载 URL 或临时预览 URL。
- 永久对象存储密钥必须由后端保管。

## 未来内网替换点

- RESTful API：实现 `src/repositories/api/` 下的 Repository。
- 文件资产与版本接口：实现 `src/repositories/api/apiFileRepository.js`。
- 对象存储直传：在 `initializeUpload` / `confirmUpload` 中接入后端签发流程。
- 文件下载与预览：通过 `requestDownload` / `getPreviewUrl` 获取后端签发的临时 URL。
- 权限与 SSO：由后端返回 `downloadPermission` 和可访问 URL，前端只展示状态。
