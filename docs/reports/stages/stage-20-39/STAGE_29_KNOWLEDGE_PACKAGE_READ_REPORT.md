# Stage 29 Knowledge Package Read Integration Report

## 1. 本阶段目标

完成知识包详情与包内文件只读 API 接入，使 API 模式下的知识检索结果在展开时读取真实 `GET /api/v1/knowledge-packages/:id` 详情。

## 2. 开发前详情调用链

- 后端 `GET /api/v1/knowledge-packages/:id` 仅返回 KnowledgePackage 基础字段。
- 前端检索结果展开时直接使用 Search API 返回的文件摘要，不再请求详情。
- localStorage 模式读取本地知识包并展示包内文件。

## 3. 最终调用链

```text
前端 ResultPanel 展开
→ knowledgePackageDetailService
→ apiKnowledgePackageRepository
→ apiClient
→ GET /api/v1/knowledge-packages/:id
→ KnowledgePackageController
→ KnowledgePackageService.findDetailById
→ KnowledgePackageRepository.findActiveDetailById
→ Prisma 单次 select 查询
```

## 4. 后端最终接口

- `GET /api/v1/knowledge-packages/:id`
- 继续使用原详情接口，未新增重复详情路由。

## 5. 是否扩展原接口

是。采用方案 A，扩展现有详情接口为完整只读详情。

## 6. 后端返回结构

返回：

- KnowledgePackage 基础字段
- `businessScene`
- `businessStage`
- `product`
- `materialType`
- `files`
- `fileCount`

## 7. 维度摘要

详情返回四个维度摘要：

- BusinessScene：`id`、`code`、`name`
- BusinessStage：`id`、`code`、`name`
- Product：`id`、`code`、`name`、`category`
- MaterialType：`id`、`code`、`name`

## 8. PackageFile

只返回：

- `deletedAt = null`
- 关联 FileAsset 未软删除

排序：

- `sortOrder asc`
- `createdAt asc`

## 9. FileAsset

返回 FileAsset 摘要：

- `id`
- `name`
- `originalFilename`
- `extension`
- `mimeType`
- `size`
- `status`
- `isEnabled`
- `description`
- `owner`
- `updatedAt`

不返回 `storageKey` 或 `storageType`。

## 10. CurrentVersion

只返回：

- `deletedAt = null`
- `isCurrent = true`
- `take = 1`

没有当前版本时返回 `currentVersion: null`。

## 11. fileCount

`fileCount` 等于实际返回的有效 files 数量。

## 12. BigInt 序列化

- FileAsset `size` 转为字符串。
- FileVersion `size` 转为字符串。
- 避免 JSON 序列化 BigInt 报错。

## 13. 安全字段过滤

后端与前端 Mapper 均不输出：

- `storageKey`
- `storageType`
- 对象存储 bucket / endpoint
- AccessKey / SecretKey
- 历史 FileVersion 列表
- Role / Permission 结构

## 14. 权限 code

详情接口继续使用现有：

```ts
PERMISSIONS.KNOWLEDGE_PACKAGE.READ
```

未新增权限 code，未修改权限结构。

## 15. 401

未认证时由现有 Authentication Guard 返回 401。前端映射为“当前开发身份未认证”。

## 16. 403

已认证但无权限时由现有 Permission Guard 返回 403。前端映射为“当前账号没有查看该知识包的权限”。

## 17. 404

知识包不存在或已软删除时返回 `NOT_FOUND`。前端映射为“知识包不存在或已被删除”。

## 18. Repository

修改：

- `backend/src/modules/knowledge-package/knowledge-package.repository.ts`

新增：

- `knowledgePackageDetailSelect`
- `KnowledgePackageDetailRecord`
- `findActiveDetailById`

Repository 只负责 Prisma 查询，不做业务映射。

## 19. Service

修改：

- `backend/src/modules/knowledge-package/knowledge-package.service.ts`

新增：

- `KnowledgePackageDetailResponse`
- `findDetailById`
- `toDetailResponse`

Service 负责 NOT_FOUND、BigInt 字符串转换、fileCount 与安全响应映射。

## 20. Controller

修改：

- `backend/src/modules/knowledge-package/knowledge-package.controller.ts`

`GET /:id` 改为调用 `findDetailById`。

## 21. 前端 API Repository

修改：

- `src/repositories/api/apiKnowledgePackageRepository.js`

新增：

- `getKnowledgePackageDetail(id)`
- `createKnowledgePackageApiRepository`

使用统一 `apiClient.get`，不直接 fetch，不手动添加 `x-dev-user`。

## 22. 前端 Service

新增：

- `src/services/knowledgePackageDetailService.js`

根据 `appConfig.dataSource` 选择 API 或 localStorage。

## 23. Mapper

新增：

- `src/mappers/knowledgePackageDetailMapper.js`

输出稳定前端详情模型，不直接把 API 原始对象放进页面 state。

## 24. 页面接入

修改：

- `src/main.jsx`
- `src/pages/WorkbenchPage.jsx`
- `src/components/result/ResultPanel.jsx`
- `src/styles.css`

ResultPanel 展开知识包时加载详情，保留原筛选条件和分页状态。

## 25. loading

显示：

```text
正在加载知识包详情...
```

## 26. empty-files

知识包存在但无文件时显示：

```text
当前知识包暂无文件
```

## 27. not-found

后端 404 或 `NOT_FOUND` 时显示：

```text
知识包不存在或已被删除
```

## 28. unauthorized

后端 401 时显示：

```text
当前开发身份未认证
```

## 29. forbidden

后端 403 时显示：

```text
当前账号没有查看该知识包的权限
```

## 30. network error

网络错误或未知错误时显示：

```text
暂时无法加载知识包详情
```

并提供重试按钮。

## 31. 竞态处理

`ResultPanel` 使用每个知识包独立的 request sequence，旧请求不会覆盖新详情。组件卸载后不会继续写入 state。

## 32. 身份切换

`detailReloadKey` 由 `auth.status` 与 `auth.currentUser.id` 组成。开发身份变化后，已展开知识包会重新请求详情。

## 33. localStorage 兼容

localStorage 模式继续调用 `knowledgePackageService.getKnowledgePackageById`，不请求后端，不要求 PostgreSQL，不影响资料维护演示能力。

## 34. curl 结果

本轮未完成真实 curl 验证。原因：当前 Codex 执行环境无法连接本机 PostgreSQL，后端 e2e 初始化报：

```text
PrismaClientInitializationError: Can't reach database server at `localhost:5432`
```

真实 curl 需在 PostgreSQL 可访问且后端启动后复验。

## 35. 浏览器联调结果

本轮未完成 API 模式浏览器真实数据联调。原因同上：当前执行环境无法访问 PostgreSQL。前端代码验收、构建和本地模式兼容已通过。

## 36. 创建文件

- `src/mappers/knowledgePackageDetailMapper.js`
- `src/mappers/knowledgePackageDetailMapper.test.js`
- `src/services/knowledgePackageDetailService.js`
- `src/services/knowledgePackageDetailService.test.js`
- `src/repositories/api/apiKnowledgePackageRepository.test.js`
- `docs/frontend/KNOWLEDGE_PACKAGE_READ_INTEGRATION_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_29_KNOWLEDGE_PACKAGE_READ_REPORT.md`

## 37. 修改文件

- `backend/src/modules/knowledge-package/knowledge-package.repository.ts`
- `backend/src/modules/knowledge-package/knowledge-package.service.ts`
- `backend/src/modules/knowledge-package/knowledge-package.controller.ts`
- `backend/src/modules/knowledge-package/knowledge-package.service.spec.ts`
- `src/repositories/api/apiKnowledgePackageRepository.js`
- `src/main.jsx`
- `src/pages/WorkbenchPage.jsx`
- `src/components/result/ResultPanel.jsx`
- `src/styles.css`

## 38. 新增依赖

无。

## 39. 前端测试

`pnpm test`：通过。

结果：

```text
37 passed, 37 total
```

## 40. 前端构建

`pnpm run build`：通过。

## 41. 后端 db:generate

`pnpm db:generate`：通过。

## 42. 后端 build

`pnpm build`：通过。

## 43. 后端 typecheck

`pnpm typecheck`：通过。

## 44. 后端 lint

`pnpm lint`：通过。

## 45. 后端 unit test

`pnpm test`：通过。

结果：

```text
34 passed, 34 total
309 passed, 309 total
```

## 46. 后端 e2e

`pnpm test:e2e`：未通过。

阻塞原因：

```text
PrismaClientInitializationError: Can't reach database server at `localhost:5432`
```

未删除、跳过或降低任何 e2e 测试。

## 47. 是否修改 Prisma Model

否。

## 48. 是否创建 Migration

否。

## 49. 是否修改 Seed

否。

## 50. 是否接入写操作

否。

## 51. 是否接入上传下载预览

否。

## 52. 是否修改资料维护

否。

## 53. 是否删除 localStorage 模式

否。

## 54. 是否修改认证或权限结构

否。

## 55. 是否加入真实密钥

否。

## 56. 当前阻塞项

- 当前 Codex 环境无法连接 `localhost:5432`，因此真实 e2e、curl 和浏览器 API 模式联调待数据库可访问环境复验。

## 57. 下一阶段建议

- 在 PostgreSQL 可访问环境中重新执行 `pnpm test:e2e`。
- 使用 `dev-system-admin` 调用 Search API 获取真实知识包 ID，再请求 `GET /api/v1/knowledge-packages/:id`。
- 用 `dev-no-permission`、缺少身份、disabled / locked 用户复验 401 / 403。
- 若业务 Seed 中缺少 KnowledgePackage、PackageFile、FileAsset、FileVersion 演示数据，应在后续专门的 Seed 阶段补充。

## 58. Stage 29 是否通过

Stage 29 代码验收通过；真实业务数据详情联调待 PostgreSQL 可访问环境复验。
