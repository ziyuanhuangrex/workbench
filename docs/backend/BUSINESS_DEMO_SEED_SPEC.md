# Business Demo Seed Spec

## 1. Seed 范围

Stage 30 只为 PostgreSQL 增加小规模业务演示数据，覆盖：

- BusinessScene
- BusinessStage
- Product
- MaterialType
- KnowledgePackage
- FileAsset
- FileVersion
- PackageFile

不迁移全部 localStorage 数据，不接入前端写 API，不接入上传、下载、预览或对象存储。

## 2. 与认证 Seed 的关系

`backend/prisma/seed.ts` 先执行 `seedAuthorizationData()`，再执行 `seedBusinessDemoData()`。

认证 Seed 的用户、角色、权限、UserRole、RolePermission 逻辑保持不变。业务演示 Seed 不创建用户、角色或权限。

## 3. 演示数据规模

- BusinessScene：3 个
- BusinessStage：3 个
- Product：5 个
- MaterialType：6 个
- KnowledgePackage：5 个
- FileAsset：8 个
- FileVersion：9 个
- PackageFile：8 个

## 4. 稳定 code

字典和知识包使用稳定 `code`：

- 场景：`research`、`production`、`operation`
- 阶段：`preparation`、`solution-design`、`bidding-delivery`
- 产品：`basic-cloud`、`gpu-cloud-server`、`qianfan-llm-platform`、`vision-quality-inspection`、`bcc`
- 材料类型：`customer-research`、`requirement-analysis`、`solution`、`solution-ppt`、`product-material`、`bidding-material`

FileAsset 使用稳定 `storageKey` 作为演示元数据唯一标识。

## 5. FileAsset 只是元数据

FileAsset 只保存文件元数据：

- 文件名
- 扩展名
- MIME Type
- size
- 非敏感演示 `storageType`
- 非敏感演示 `storageKey`

不保存文件二进制，不保存本机文件路径，不声称演示对象真实存在。

## 6. FileVersion current 规则

- 每个 FileAsset 至少一个 FileVersion。
- 每个 FileAsset 最多一个有效 `isCurrent=true`。
- `vision-gpu-solution-ppt` 包含一个历史版本和一个 current version，用于验证详情接口只返回当前版本。

## 7. PackageFile 关联规则

- PackageFile 关联 KnowledgePackage 与 FileAsset。
- PackageFile 不关联 FileVersion。
- 每个知识包至少关联一个有效 FileAsset。
- 同一知识包与同一文件资产不重复建立有效关系。

## 8. 幂等策略

Seed 使用：

- 稳定 `code`
- 稳定 `storageKey`
- 查询后创建或恢复
- Prisma transaction

已存在且未软删除的 Seed 管理记录不覆盖用户手动修改的非必要字段。已软删除的 Seed 管理记录会恢复，保留原 id，并 `version + 1`。

## 9. 软删除恢复策略

只恢复明确属于 Seed 的稳定记录：

- code 命中的 BusinessScene / BusinessStage / Product / MaterialType / KnowledgePackage
- storageKey 命中的 FileAsset / FileVersion
- KnowledgePackage + FileAsset 命中的 PackageFile

不会恢复与 Seed 无关的用户自建数据。

## 10. 事务边界

业务演示 Seed 使用一个明确事务：

```text
字典维度
→ 知识包
→ 文件资产
→ 文件版本
→ 包内文件关系
```

如果任一步失败，业务演示 Seed 不会出现只写入一半的状态。

## 11. 安全字段

Seed 不包含：

- 真实 AccessKey
- SecretKey
- Bucket
- Endpoint
- 本机绝对路径
- 文件二进制

`storageType` 使用 `DEMO_METADATA`，`storageKey` 使用 `demo/business/...`。

## 12. 不连接对象存储

本阶段不连接 BOS、S3、MinIO 或任何对象存储 SDK。

## 13. 不迁移全部 localStorage 数据

本阶段只创建少量关系完整的 PostgreSQL 演示数据，不把前端 localStorage 的所有演示知识包迁入数据库。

## 14. 本地执行方式

在 `backend/` 下执行：

```bash
pnpm db:generate
pnpm db:seed
```

建议连续执行两次 `pnpm db:seed` 验证幂等。

## 15. 生产环境禁止自动执行

该 Seed 用于开发演示和联调，不应在生产环境自动执行。生产数据初始化应由正式数据治理流程控制。
