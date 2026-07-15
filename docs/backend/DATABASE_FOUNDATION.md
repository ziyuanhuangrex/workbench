# Database Foundation

日期：2026-07-14

## 1. ORM

后端正式选用 Prisma。

原因：

- TypeScript 类型支持优秀
- Prisma Client 类型安全
- Migration 能力成熟
- 社区活跃
- 维护成本较低
- 适合中大型后台服务逐步演进

项目不得再引入：

- TypeORM
- Sequelize
- MikroORM

## 2. Database

数据库正式选用 PostgreSQL。

原因：

- 企业级关系型数据库
- Prisma 官方支持成熟
- JSON 能力强
- 事务完善
- 扩展性好

本阶段不要求本地必须安装 PostgreSQL。

## 3. Prisma Schema

Prisma schema 位于：

```text
backend/prisma/schema.prisma
```

当前仅包含：

- `generator client`
- `datasource db`

本阶段不定义任何业务 Model。

## 4. Migration

迁移命令：

```bash
pnpm db:migrate
pnpm db:migrate:deploy
```

生成 Prisma Client：

```bash
pnpm db:generate
```

注意：

- 本阶段不创建业务表。
- 后续每次新增业务 Model 时必须通过 Prisma Migration 管理 schema 变更。
- 生产环境使用 `pnpm db:migrate:deploy`。

## 5. Connection

数据库连接由 `DatabaseModule` 和 `DatabaseService` 管理。

位置：

```text
backend/src/infrastructure/database/database.module.ts
backend/src/infrastructure/database/database.service.ts
```

规则：

- 所有模块通过 `DatabaseModule` 获取数据库能力。
- 不允许业务模块自行创建 PrismaClient。
- 不允许业务模块直接读取 `DATABASE_URL`。
- `DATABASE_URL` 未配置时，后端不主动连接数据库，数据库健康检查返回 `skipped`。

## 6. DatabaseModule 生命周期

`DatabaseService` 继承 PrismaClient，并实现：

- `onModuleInit`
- `onModuleDestroy`

生命周期：

1. 如果配置了 `DATABASE_URL`，模块初始化时执行 `$connect()`。
2. 如果未配置 `DATABASE_URL`，跳过连接，避免本地无数据库时服务无法启动。
3. 模块销毁时，如果已连接，则执行 `$disconnect()`。

## 7. Database Health

数据库健康检查方法：

```text
DatabaseService.checkHealth()
```

返回状态：

- `ok`：数据库可连接
- `skipped`：未配置 `DATABASE_URL`
- `error`：连接或查询失败

本阶段不把数据库健康检查合并进 `/health`，避免没有数据库时破坏基础健康检查。

## 8. Transaction

统一事务入口：

```ts
databaseService.runInTransaction(async (tx) => {
  // use tx in future service logic
})
```

规则：

- 未来 Service 使用 Prisma Transaction。
- 不封装复杂事务框架。
- 不在业务代码里手动管理连接生命周期。

## 9. Soft Delete Design

未来所有业务 Entity 统一使用：

```text
deletedAt DateTime?
```

原因：

- 能保留删除时间
- 能支持恢复能力
- 能支持审计追踪
- 比 `isDeleted boolean` 表达力更强
- 避免真正 delete 导致历史关系丢失

规范：

- 查询默认过滤 `deletedAt IS NULL`
- 删除操作默认更新 `deletedAt`
- 只有明确的数据清理任务才允许物理删除

本阶段不实现软删除代码。

## 10. Optimistic Lock Design

未来所有需要并发保护的业务 Entity 统一使用：

```text
version Int
```

更新规则：

1. 查询时返回当前 `version`。
2. 更新时使用 `id + version` 作为条件。
3. 更新成功时 `version + 1`。
4. 如果更新影响行数为 0，返回版本冲突。

本阶段不实现乐观锁代码。

## 11. Repository Guideline

本阶段不创建 `BaseRepository`。

未来规则：

- 简单 CRUD 可以在 Service 中直接使用 Prisma Client。
- 当查询逻辑跨多个 Service 复用时，可以封装 Repository。
- 当查询涉及复杂条件、聚合或权限过滤时，可以封装 Repository。
- Repository 不应隐藏事务边界。
- Repository 不应直接读取环境变量。
- Repository 不应自行创建 PrismaClient。

## 12. Configuration

数据库配置统一由 Config 模块管理：

```text
DATABASE_URL
```

读取入口：

```text
AppConfigService.database
```

禁止：

- 在业务模块中直接读取 `process.env.DATABASE_URL`
- 在前端 `VITE_` 环境变量中保存数据库连接信息
- 提交真实数据库密码
