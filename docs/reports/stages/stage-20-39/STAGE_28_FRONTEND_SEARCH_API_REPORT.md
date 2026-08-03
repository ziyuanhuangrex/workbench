# Stage 28 Frontend Search API Integration Report

## 1. 本阶段目标

本阶段目标是让前端知识检索在 API 模式下调用真实后端：

```http
GET /api/v1/search/knowledge-packages
```

同时保留 localStorage 演示模式，不接入任何写操作。

## 2. 开发前调用链

开发前知识检索调用链：

```text
App
  ↓
documentService.getKnowledgePackages
  ↓
knowledgePackageService
  ↓
local/API KnowledgePackageRepository
  ↓
localStorage 数据
```

API KnowledgePackage Repository 仍是占位实现，未调用 Search API。

## 3. 最终调用链

阶段 28 后：

```text
App search state
  ↓
searchService.searchKnowledgePackages
  ↓
localStorage 模式：knowledgePackageService.getKnowledgePackages
API 模式：searchApiRepository.searchKnowledgePackages
  ↓
apiClient.get('/search/knowledge-packages?...')
  ↓
后端 Search API
```

## 4. 数据模式切换

继续使用：

```text
appConfig.dataSource
```

- `localStorage` / `local`：本地数据。
- `api`：真实 Search API。

Repository 选择逻辑未散落到页面组件。

## 5. Search API Repository

新增：

```text
src/repositories/api/searchApiRepository.js
```

职责：

- 构造 `URLSearchParams`。
- 删除空值、空字符串、undefined、null。
- 调用统一 `apiClient.get`。
- 不手动添加 `x-dev-user`。
- 不直接读取环境变量。
- 不直接 fetch。

## 6. Search Service

新增：

```text
src/services/searchService.js
```

职责：

- 统一 localStorage / API 检索入口。
- 标准化筛选参数。
- API 模式调用 Search API Repository。
- localStorage 模式调用本地知识包 Service。
- 映射后端结果为前端稳定模型。

## 7. 参数映射

| 前端参数 | 后端参数 |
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

关键词 trim 后为空不发送。

未选择条件不发送。

## 8. 结果映射

新增：

```text
src/mappers/searchResultMapper.js
```

前端稳定知识包模型保留：

- `id`
- `code`
- `name`
- `description`
- `owner`
- `status`
- `isEnabled`
- `updatedAt`
- `businessScene`
- `businessStage`
- `product`
- `materialType`
- `files`
- `fileCount`

包内文件保留：

- `packageFileId`
- `displayName`
- `sortOrder`
- `isRequired`
- `note`
- `fileAsset`
- `currentVersion`

`currentVersion=null` 时页面不报错。

不暴露：

- `storageKey`
- `storageType`
- 历史 FileVersion 列表

## 9. 分页

已接入：

- `pagination.page`
- `pagination.pageSize`
- `pagination.total`
- `pagination.totalPages`

结果区新增最小分页控件：

- 上一页
- 下一页
- 第 N / M 页

筛选条件变化后回到第 1 页。

## 10. loading

检索请求期间展示：

```text
正在检索匹配知识包...
```

已有结果重新请求时保留旧结果并显示轻量 loading。

## 11. empty

请求成功但无结果时显示空状态。

空状态不同于错误状态。

## 12. unauthorized

401 映射为：

```text
当前开发身份未认证
```

不会被当作空结果。

## 13. forbidden

403 映射为：

```text
当前账号没有检索权限
```

不会被当作网络错误。

## 14. network error

网络错误映射为：

```text
暂时无法连接后端服务
```

提供重新检索入口。

## 15. 身份切换行为

Search effect 依赖：

```text
auth.currentUser.id
```

开发身份切换后 AuthProvider 刷新 CurrentUser，检索会重新触发。

## 16. 竞态请求处理

使用 request sequence id。

只有最后一次请求可以写入结果状态，旧请求不会覆盖新结果。

## 17. localStorage 模式验证

前端测试覆盖 localStorage 模式：

- 使用本地 Service。
- 不调用 Search API Repository。
- 保持分页结构。

## 18. API 模式验证

前端测试覆盖 API 模式：

- 使用 Search API Repository。
- 参数映射正确。
- 后端结果映射正确。
- `size` 保持字符串。
- `currentVersion=null` 安全。
- 不暴露 `storageKey`。

## 19. curl 结果

当前 Codex 沙箱中未完成真实 curl 联调。

执行：

```bash
curl -i -H "x-dev-user: dev-system-admin" "http://localhost:3000/api/v1/search/knowledge-packages?page=1&pageSize=20"
```

结果：

```text
Failed to connect to localhost port 3000
```

当前环境中没有可访问的后端服务。

## 20. 浏览器联调结果

未完成真实浏览器联调。

原因：

- 当前 Codex 沙箱无法连接本机 PostgreSQL，后端 e2e 和后端启动链路受 P1001 阻塞。
- 当前未能在沙箱中访问本地后端端口 3000。

## 21. 创建文件

- `src/mappers/searchResultMapper.js`
- `src/repositories/api/searchApiRepository.js`
- `src/repositories/api/searchApiRepository.test.js`
- `src/services/searchService.js`
- `src/services/searchService.test.js`
- `docs/frontend/SEARCH_API_INTEGRATION_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_28_FRONTEND_SEARCH_API_REPORT.md`

## 22. 修改文件

- `src/main.jsx`
- `src/pages/WorkbenchPage.jsx`
- `src/components/result/ResultPanel.jsx`
- `src/styles.css`

## 23. 新增依赖

无。

## 24. 前端测试结果

命令：

```bash
pnpm test
```

结果：

```text
通过。29 个测试全部通过。
```

## 25. 前端构建结果

命令：

```bash
pnpm run build
```

结果：

```text
通过。Vite production build 成功。
```

## 26. 后端 db:generate

命令：

```bash
cd backend
pnpm db:generate
```

结果：

```text
通过。
```

## 27. 后端 build

命令：

```bash
cd backend
pnpm build
```

结果：

```text
通过。
```

## 28. 后端 typecheck

命令：

```bash
cd backend
pnpm typecheck
```

结果：

```text
通过。
```

## 29. 后端 lint

命令：

```bash
cd backend
pnpm lint
```

结果：

```text
通过。
```

## 30. 后端 unit test

命令：

```bash
cd backend
pnpm test
```

结果：

```text
通过。34 个测试套件、306 个测试全部通过。
```

## 31. 后端 e2e

命令：

```bash
cd backend
pnpm test:e2e
```

结果：

```text
失败。
```

原因：

```text
PrismaClientInitializationError: Can't reach database server at `localhost:5432`
```

当前 Codex 沙箱无法访问本机 PostgreSQL。

## 32. 是否修改 Prisma Model

否。

## 33. 是否创建 Migration

否。

## 34. 是否修改 Seed

否。

## 35. 是否修改认证结构

否。

## 36. 是否修改权限结构

否。

## 37. 是否接入写操作

否。

## 38. 是否修改资料维护

否。

## 39. 是否删除 localStorage 模式

否。

## 40. 是否修改前端其它业务

否。

## 41. 是否加入真实密钥

否。

## 42. 当前阻塞项

- 当前 Codex 沙箱无法连接 `localhost:5432`。
- 当前 Codex 沙箱未能访问后端 `localhost:3000`。
- 因此真实 curl 与浏览器联调待本机终端环境复验。

## 43. 下一阶段建议

1. 在本机终端启动后端和前端 API 模式，完成浏览器联调。
2. 如果数据库中没有 KnowledgePackage 业务数据，补充只读演示业务 Seed。
3. 逐步接入只读字典 API，避免 API 模式下筛选维度使用本地演示 ID。
4. 后续再迁移资料维护写操作。

## 44. Stage 28 是否通过

```text
Stage 28 代码验收通过，真实 curl 与浏览器联调待本机可访问后端和 PostgreSQL 后复验。
```

不能写完整端到端验收通过。
