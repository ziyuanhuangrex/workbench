# Knowledge Package Read Integration Spec

## 阶段范围

Stage 29 只接入知识包详情与包内文件只读链路，不接入知识包创建、编辑、删除、包内文件维护、上传、下载、预览、收藏或最近使用 API。

## 最终调用链

API 模式：

```text
ResultPanel 展开知识包
→ WorkbenchPage
→ App.handleLoadPackageDetail
→ knowledgePackageDetailService.getKnowledgePackageDetail
→ apiKnowledgePackageRepository.getKnowledgePackageDetail
→ apiClient.get('/knowledge-packages/:id')
→ mapKnowledgePackageDetail
→ ResultPanel 展示详情
```

localStorage 模式：

```text
ResultPanel 展开知识包
→ knowledgePackageDetailService.getKnowledgePackageDetail
→ knowledgePackageService.getKnowledgePackageById
→ mapKnowledgePackageDetail
→ ResultPanel 展示本地详情
```

## 双数据模式

- `appConfig.dataSource === "api"` 时请求真实后端详情接口。
- 非 API 模式继续读取本地 `knowledgePackageService`，不要求后端或 PostgreSQL。
- 页面组件不直接调用 `fetch`，也不手动添加 `x-dev-user`。

## 前端详情模型

详情模型由 `src/mappers/knowledgePackageDetailMapper.js` 输出，包含：

- 知识包基础字段：`id`、`code`、`name`、`description`、`owner`、`status`、`isEnabled`、`updatedAt`
- 维度摘要：`businessScene`、`businessStage`、`product`、`materialType`
- 包内文件：`files` / `documents`
- 文件计数：`fileCount`

包内文件包含：

- `packageFileId`
- `displayName`
- `sortOrder`
- `isRequired`
- `note`
- `fileAsset`
- `currentVersion`

## 安全字段

Mapper 不输出：

- `storageKey`
- `storageType`
- 对象存储 bucket / endpoint
- 历史版本列表
- 权限集合或用户角色结构

## currentVersion 规则

- 有当前版本时展示当前版本摘要。
- `currentVersion === null` 时页面显示“暂无可用版本”。
- 文件大小统一保留为字符串，避免 BigInt 序列化风险。

## 页面状态

ResultPanel 展开详情时支持：

- `loading`：正在加载知识包详情...
- `success`：展示知识包详情与文件列表
- `empty-files`：当前知识包暂无文件
- `not-found`：知识包不存在或已被删除
- `unauthorized`：当前开发身份未认证
- `forbidden`：当前账号没有查看该知识包的权限
- `network-error` / `error`：暂时无法加载知识包详情，并提供重试

## 竞态与身份切换

- `ResultPanel` 使用每个知识包独立的 request sequence，快速点击多个知识包时旧请求不会覆盖新详情。
- `detailReloadKey` 随开发身份变化传入，身份切换后展开中的知识包会重新请求详情。
- 组件卸载后不会继续写入详情状态。

## 未接入能力

本阶段未接入：

- 资料维护写 API
- 知识包创建 / 编辑 / 删除 API
- 包内文件添加 / 删除 / 排序 API
- 文件上传、下载、预览
- 对象存储和签名 URL
- Favorite / RecentUsage 前端 API
