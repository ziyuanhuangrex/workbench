# Frontend Search API Integration Spec

## 1. 接入范围

阶段 28 只接入前端知识检索只读能力：

```http
GET /api/v1/search/knowledge-packages
```

本阶段不接入知识包写操作、资料维护写操作、文件上传、下载、预览、Favorite、RecentUsage、对象存储或百度 SSO。

## 2. localStorage / API 双模式

### localStorage 模式

- 不要求后端运行。
- 不调用 Search API。
- 继续使用本地知识包数据。
- 保留当前渐进式筛选体验。

### API 模式

- 通过统一 API Client 调用后端 Search API。
- 自动携带开发身份 Header。
- 由 AuthProvider 负责 `/auth/me` 初始化。
- 不在组件中直接 `fetch`。

## 3. 前端调用链

最终调用链：

```text
WorkbenchPage
  ↓
App search state
  ↓
searchService
  ↓
searchApiRepository / localKnowledgePackageService
  ↓
apiClient / localStorage Repository
```

## 4. Search 参数映射

| 前端筛选 | 后端参数 |
| --- | --- |
| `query` | `keyword` |
| `sceneId` | `businessSceneId` |
| `workflowStageId` | `businessStageId` |
| `productId` | `productId` |
| `workflowTaskId` / `materialTypeId` | `materialTypeId` |
| `page` | `page` |
| `pageSize` | `pageSize` |
| `sortBy` | `sortBy` |
| `sortOrder` | `sortOrder` |

未选择的条件不发送。

关键词会先 `trim`，trim 后为空则不发送。

## 5. 渐进式检索

前端继续保持：

```text
选择多少条件，就按照多少条件检索。
```

不要求用户必须选满场景、工作流、工作产出和产品。

## 6. Repository 职责

`searchApiRepository` 只负责：

- 构造 URLSearchParams。
- 调用 `apiClient.get`。
- 返回后端响应。

它不负责：

- React state。
- UI 提示。
- localStorage 身份。
- 手动添加 `x-dev-user`。

## 7. Service 职责

`searchService` 负责：

- 判断 `appConfig.dataSource`。
- API 模式调用 `searchApiRepository`。
- localStorage 模式调用本地知识包查询能力。
- 标准化查询参数。
- 映射后端结果为前端稳定模型。

## 8. 页面状态

检索状态包括：

- `idle`
- `loading`
- `success`
- `empty`
- `unauthorized`
- `forbidden`
- `network-error`
- `error`

401 不显示为空结果。

403 不显示为网络错误。

## 9. 分页

前端接入后端分页结构：

```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

当前实现采用最小分页控件：

- 上一页
- 下一页
- 当前页 / 总页数

筛选条件变化后回到第 1 页。

## 10. CurrentVersion 映射

每个包内文件保留：

- `packageFileId`
- `displayName`
- `sortOrder`
- `isRequired`
- `note`
- `fileAsset`
- `currentVersion`

`currentVersion` 不存在时保持 `null`。

## 11. size 字符串规则

后端返回的 `currentVersion.size` 统一保留为字符串。

前端不擅自转 Number，避免超过 JavaScript 安全整数。

## 12. 不暴露 storageKey

前端映射层不会把以下字段放入页面模型：

- `storageKey`
- `storageType`
- 历史 FileVersion 列表

## 13. 错误区分

复用现有 API 错误类型：

- 401：`unauthorized`
- 403：`forbidden`
- 网络错误：`network-error`
- 其它 HTTP 错误：`error`

## 14. 开发身份切换

开发身份切换后：

- AuthProvider 重新请求 `/auth/me`。
- Search effect 依赖 `currentUser.id`，会重新触发检索。
- 旧请求通过 request sequence id 防止覆盖新结果。

## 15. 防止竞态请求

当前使用 request sequence id。

只有最后一次请求允许写入结果状态。

## 16. 当前未接入的写操作

本阶段未接入：

- KnowledgePackage 创建、编辑、删除。
- FileAsset 创建、编辑。
- FileVersion。
- PackageFile 写操作。
- Favorite。
- RecentUsage。
- 文件上传、下载、预览。

## 17. 后续 Repository 迁移顺序

建议后续按以下顺序迁移：

1. 只读字典接口。
2. KnowledgePackage 详情读取。
3. 资料维护写操作。
4. FileAsset / FileVersion。
5. PackageFile。
6. Favorite / RecentUsage。

