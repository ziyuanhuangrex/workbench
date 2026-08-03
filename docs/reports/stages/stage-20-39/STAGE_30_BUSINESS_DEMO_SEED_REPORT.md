# Stage 30 Business Demo Data Seed Report

## 1. 本阶段目标

为 PostgreSQL 初始化一套小规模、关系完整、可幂等执行的业务演示数据，使以下链路具备真实数据库数据：

```text
Search API
→ KnowledgePackage
→ PackageFile
→ FileAsset
→ Current FileVersion
```

## 2. Seed 文件结构

本阶段复用现有：

- `backend/prisma/seed.ts`

新增独立函数：

- `seedBusinessDemoData(client)`

主流程：

```text
seedAuthorizationData
→ seedBusinessDemoData
```

## 3. 认证 Seed 是否保持不变

保持不变。未修改开发用户、角色、权限、UserRole、RolePermission 的业务语义。

## 4. BusinessScene 数据

3 条：

- `research`：研发域
- `production`：生产域
- `operation`：经营域

## 5. BusinessStage 数据

3 条：

- `preparation`：前期准备
- `solution-design`：方案设计
- `bidding-delivery`：投标交付

## 6. Product 数据

5 条：

- `basic-cloud`：基础云
- `gpu-cloud-server`：GPU 云服务器
- `qianfan-llm-platform`：千帆大模型平台
- `vision-quality-inspection`：视觉质检
- `bcc`：BCC

## 7. ProductCategory 数据，如适用

当前 Prisma Schema 没有 ProductCategory Model。Product 使用现有 `category` 字段，因此本阶段未创建 ProductCategory。

## 8. MaterialType 数据

6 条：

- `customer-research`：客户调研
- `requirement-analysis`：需求分析
- `solution`：解决方案
- `solution-ppt`：方案 PPT
- `product-material`：产品资料
- `bidding-material`：投标材料

## 9. KnowledgePackage 数据

5 条：

- `manufacturing-basic-cloud-research`：制造客户基础云调研材料包
- `vision-inspection-gpu-solution`：视觉质检 GPU 算力套餐方案
- `production-inspection-gpu-spec`：产线巡检 GPU 加速卡规格速查
- `qianfan-manufacturing-solution`：千帆大模型平台制造业方案包
- `bcc-customer-faq-package`：BCC 客户常见问题材料包

每个知识包均关联一个 BusinessScene、BusinessStage、Product、MaterialType。

## 10. FileAsset 数据

8 条：

- 制造客户基础云调研模板
- 基础云客户需求访谈清单
- 视觉质检 GPU 算力方案 PPT
- GPU 云服务器套餐预算清单
- GPU 加速卡规格速查表
- 千帆制造业解决方案材料
- 千帆 AppBuilder 制造案例说明
- BCC 客户常见问题清单

FileAsset 仅保存演示元数据，不保存文件内容。

## 11. FileVersion 数据

9 条。

每个 FileAsset 至少 1 个 FileVersion；`vision-gpu-solution-ppt` 额外包含一个历史版本，用于验证详情接口只返回 current version。

## 12. PackageFile 数据

8 条。

每个 KnowledgePackage 至少关联一个 FileAsset。PackageFile 只关联 FileAsset，不关联 FileVersion。

## 13. 数据规模

```text
BusinessScene: 3
BusinessStage: 3
Product: 5
MaterialType: 6
KnowledgePackage: 5
FileAsset: 8
FileVersion: 9
PackageFile: 8
```

## 14. 稳定业务标识

- 字典和知识包使用稳定 `code`。
- FileAsset 使用稳定 `storageKey`。
- FileVersion 使用 `fileAssetId + versionNumber`。
- PackageFile 使用 `knowledgePackageId + fileAssetId` 查询后创建或恢复。

## 15. 幂等策略

- 已存在且未软删除：保持 existing，不覆盖用户手动修改。
- 已存在且软删除：恢复 deletedAt=null，version+1。
- 不存在：创建。

连续执行不应产生重复数据。

## 16. 软删除恢复策略

只恢复 Seed 管理的稳定记录，不恢复用户自建且与 Seed 无关的数据。

## 17. 事务边界

`seedBusinessDemoData` 使用一个明确 Prisma transaction，覆盖：

```text
BusinessScene / BusinessStage / Product / MaterialType
→ KnowledgePackage
→ FileAsset
→ FileVersion
→ PackageFile
```

## 18. 安全检查

静态测试验证：

- 不包含 AccessKey / SecretKey / 私钥样式文本
- 不包含本机绝对文件路径
- FileAsset `storageType` 为 `DEMO_METADATA`
- FileAsset `storageKey` 以 `demo/business/` 开头
- 不保存文件二进制
- 开发用户 `userType` 不使用 `DEVELOPMENT`

## 19. 创建文件

- `backend/prisma/seed.spec.ts`
- `docs/backend/BUSINESS_DEMO_SEED_SPEC.md`
- `docs/reports/stages/stage-20-39/STAGE_30_BUSINESS_DEMO_SEED_REPORT.md`

## 20. 修改文件

- `backend/prisma/seed.ts`

## 21. 新增依赖

无。

## 22. db:generate

`pnpm db:generate`：通过。

## 23. build

`pnpm build`：通过。

## 24. typecheck

`pnpm typecheck`：通过。

## 25. lint

`pnpm lint`：通过。

## 26. unit test

`pnpm test`：通过。

结果：

```text
35 passed, 35 total
315 passed, 315 total
```

## 27. 第一次 db:seed

`pnpm db:seed`：未通过。

原因：

```text
PrismaClientInitializationError: Can't reach database server at `localhost:5432`
```

错误发生在认证 Seed 的事务开启阶段，业务演示 Seed 未实际写入。

## 28. 第二次 db:seed

未执行。第一次已因 PostgreSQL 不可达失败，继续执行不会得到有效幂等结论。

## 29. Seed 是否幂等

代码层面已实现幂等策略，并有静态测试覆盖唯一性和关系完整性。

真实数据库幂等执行待 PostgreSQL 可访问环境复验。

## 30. Prisma Studio 检查

未执行。当前环境无法连接 `localhost:5432` PostgreSQL。

## 31. Search API curl

未执行。当前环境无法连接 PostgreSQL，后端无法完成真实业务数据查询。

## 32. 详情 API curl

未执行。当前环境无法连接 PostgreSQL。

## 33. 权限验证

未执行真实 curl。认证和权限 Seed 未修改。

待 PostgreSQL 可访问后验证：

- `dev-system-admin`
- `dev-knowledge-admin`
- `dev-knowledge-user`
- `dev-no-permission`
- 缺少身份
- `dev-disabled-user`
- `dev-locked-user`

## 34. 前端浏览器验证

未执行 API 模式真实浏览器联调。当前数据库不可达。

前端构建验证：

`pnpm run build`：通过。

## 35. 是否修改 Prisma Model

否。

## 36. 是否创建 Migration

否。

## 37. 是否修改历史 Migration

否。

## 38. 是否修改认证 Seed

否。仅在同一文件中新增业务演示 Seed 数据和函数，未改变认证 Seed 逻辑。

## 39. 是否修改业务代码

否。未修改 Controller、Service、Repository、DTO 或前端业务组件。

## 40. 是否加入真实文件或密钥

否。

## 41. 当前阻塞项

当前执行环境无法连接 `localhost:5432` PostgreSQL：

```text
PrismaClientInitializationError: Can't reach database server at `localhost:5432`
```

因此真实 Seed 写入、Prisma Studio、Search API、详情 API、前端 API 模式联调均待本机数据库可访问环境复验。

## 42. 下一阶段建议

在 PostgreSQL 可访问环境中按顺序执行：

```bash
cd backend
pnpm db:seed
pnpm db:seed
pnpm test:e2e
```

随后启动后端并验证：

- `GET /api/v1/search/knowledge-packages`
- `GET /api/v1/knowledge-packages/:id`
- 401 / 403 / 200 权限场景
- 前端 API 模式知识检索与详情展开

## 43. Stage 30 是否通过

Stage 30 代码完成，真实 Seed 与联调待 PostgreSQL 可访问环境复验。
