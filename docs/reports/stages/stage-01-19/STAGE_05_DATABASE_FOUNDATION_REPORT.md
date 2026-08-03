# 企业知识工作台后端开发阶段 5：数据库基础设施报告

日期：2026-07-14

## 1. 安装依赖

目标新增依赖：

- `@prisma/client`
- `prisma`

实际执行：

```bash
cd backend
pnpm add @prisma/client
pnpm add -D prisma
```

结果：

- 未成功。
- pnpm 当前环境出现 store 不一致问题，随后尝试使用临时 store 重装。
- 重装过程中官方 npm registry tarball 下载失败。

错误包括：

```text
ERR_PNPM_UNEXPECTED_STORE
ERR_SQLITE_ERROR unable to open database file
ENOTFOUND registry.npmjs.org
fetch failed
```

说明：

- `backend/package.json` 已按阶段 5 要求声明 Prisma 依赖。
- `backend/pnpm-lock.yaml` 已存在，但未能在本次执行中更新为包含 Prisma 的锁文件。
- 当前 `backend/node_modules` 在重装尝试后不可用，需要在网络可用环境重新执行 `pnpm install`。

## 2. 新增目录

- `backend/prisma/`
- `backend/src/config/database/`
- `backend/src/infrastructure/database/`

## 3. 新增文件

- `backend/prisma/schema.prisma`
- `backend/src/config/database/database.config.ts`
- `backend/src/infrastructure/database/database.module.ts`
- `backend/src/infrastructure/database/database.service.ts`
- `backend/src/infrastructure/database/database.service.spec.ts`
- `docs/backend/DATABASE_FOUNDATION.md`
- `docs/reports/stages/stage-01-19/STAGE_05_DATABASE_FOUNDATION_REPORT.md`

## 4. Database Module

新增：

- `DatabaseModule`
- `DatabaseService`

职责：

- 管理 Prisma Client 生命周期
- 统一数据库连接入口
- 提供数据库健康检查方法
- 提供统一事务入口

`DatabaseModule` 已接入 `BackendInfrastructureModule`。

## 5. Prisma

新增 Prisma schema：

```text
backend/prisma/schema.prisma
```

当前只包含：

- `generator client`
- `datasource db`

本阶段没有定义任何业务 Model。

## 6. Migration

新增 package scripts：

- `db:generate`
- `db:migrate`
- `db:migrate:deploy`
- `db:studio`

本阶段未创建 migration 文件，因为 schema 中没有业务 Model。

## 7. Database Config

新增：

- `DATABASE_URL`
- `DatabaseConfig`
- `AppConfigService.database`

规则：

- 数据库配置统一从 Config 模块读取。
- 业务模块不得直接读取 `process.env.DATABASE_URL`。
- `DATABASE_URL` 未配置时，数据库连接跳过，不影响基础服务启动。

## 8. 事务方案

新增：

```text
DatabaseService.runInTransaction()
```

内部使用 Prisma `$transaction`。

本阶段不封装复杂事务框架。

## 9. SoftDelete Design

文档位置：

```text
docs/backend/DATABASE_FOUNDATION.md
```

规范：

- 未来业务 Entity 使用 `deletedAt DateTime?`
- 不使用 boolean 表示删除
- 默认查询过滤 `deletedAt IS NULL`
- 默认删除为更新 `deletedAt`

本阶段不实现软删除代码。

## 10. Optimistic Lock Design

文档位置：

```text
docs/backend/DATABASE_FOUNDATION.md
```

规范：

- 未来使用 `version Int`
- 更新时使用 `id + version`
- 更新成功后 `version + 1`
- 更新失败返回版本冲突

本阶段不实现乐观锁代码。

## 11. Repository Guideline

文档位置：

```text
docs/backend/DATABASE_FOUNDATION.md
```

规则：

- 不创建 BaseRepository
- 简单逻辑可直接使用 Prisma
- 复用复杂查询再封装 Repository
- Repository 不隐藏事务边界
- Repository 不自行创建 PrismaClient

## 12. 运行结果

由于依赖安装未完成，本阶段无法进行真实 build/typecheck/lint/test。

实际尝试执行：

```bash
cd backend
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

结果：

- 四个命令均在 pnpm 自动依赖补齐阶段失败。
- 共同错误为无法从官方 npm registry 获取 Prisma 及其它依赖 tarball。

典型错误：

```text
ERR_PNPM_META_FETCH_FAIL
GET https://registry.npmjs.org/prisma: fetch failed
ENOTFOUND registry.npmjs.org
```

当前阻塞：

- `backend/node_modules` 不可用
- `@prisma/client` 和 `prisma` 未实际安装成功
- `backend/pnpm-lock.yaml` 未包含本阶段新增依赖

## 13. build

未执行成功。

原因：

- 依赖安装失败，后端 `node_modules` 不可用。

## 14. typecheck

未执行成功。

原因同上。

## 15. lint

未执行成功。

原因同上。

## 16. test

未执行成功。

原因同上。

已新增数据库健康检查跳过场景的单元测试：

- `backend/src/infrastructure/database/database.service.spec.ts`

## 17. 是否修改前端

否。

## 18. 是否新增业务 Entity

否。

确认未新增：

- User
- Role
- Permission
- Product
- KnowledgePackage
- File
- Tag
- Department
- Favorite
- RecentUsage
- OperationLog
- DownloadLog

`schema.prisma` 中没有任何业务 Model。

## 19. 下一阶段建议

进入下一阶段前建议先完成：

1. 恢复 npm registry 访问，或使用公司内网 npm registry。
2. 在 `backend/` 重新执行 `pnpm install`。
3. 执行 `pnpm db:generate`。
4. 执行：
   - `pnpm build`
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm test`
5. 在允许端口监听的环境中重新执行 e2e 与接口验证。

不建议在 Prisma 依赖安装和 Client 生成完成前进入业务 Entity 开发。

## 20. 整改与重新验收记录（2026-07-14）

本次执行范围：

- 运行验证
- 最小修复
- 阶段 5 重新验收

未进入阶段 6。

### 20.1 当前真实状态检查

已检查：

- `backend/package.json`
- `backend/pnpm-lock.yaml`
- `backend/node_modules`
- `backend/node_modules/@prisma/client`
- `backend/node_modules/.prisma/client`
- `backend/prisma/schema.prisma`
- `backend/src/infrastructure/database/database.module.ts`
- `backend/src/infrastructure/database/database.service.ts`
- `backend/src/config/database/database.config.ts`
- `backend/.env.example`

检查结果：

- `backend/package.json` 已声明：
  - `@prisma/client`
  - `prisma`
- `backend/pnpm-lock.yaml` 存在，但未包含 Prisma 依赖条目。
- `backend/node_modules` 存在。
- `backend/node_modules/@prisma/client` 不存在。
- `backend/node_modules/.prisma/client` 不存在。
- `backend/prisma/schema.prisma` 不包含任何业务 Model。

### 20.2 pnpm 配置检查

执行：

```bash
cd backend
pnpm config get registry
pnpm store path
pnpm config get store-dir
```

结果：

```text
registry: https://registry.npmjs.org/
store path: /Users/huangziyuan/Documents/Codex/2026-07-06/react-vite-demo-1-2-3/.pnpm-store/v11
store-dir: undefined
```

未切换 npm registry。

### 20.3 Prisma 安装复验

执行：

```bash
cd backend
pnpm install
```

结果：

- 未通过。
- pnpm 在解析 Prisma 依赖时访问官方 npm registry 失败。

错误：

```text
ERR_PNPM_META_FETCH_FAIL
GET https://registry.npmjs.org/prisma: fetch failed
ENOTFOUND registry.npmjs.org
```

因此：

- Prisma 未实际安装成功。
- `backend/pnpm-lock.yaml` 未更新 Prisma 条目。

### 20.4 Prisma Client 生成复验

执行：

```bash
cd backend
pnpm db:generate
```

结果：

- 未通过。
- 原因：`prisma` / `@prisma/client` 依赖缺失，pnpm 自动补齐依赖时仍无法访问官方 npm registry。

因此：

- Prisma Client 未生成。
- `backend/node_modules/.prisma/client` 不存在。

### 20.5 build 复验

执行：

```bash
cd backend
pnpm build
```

结果：

- 未通过。
- 命令在 pnpm 自动依赖补齐阶段失败。
- 未进入 Nest 编译阶段。

错误：

```text
GET https://registry.npmjs.org/prisma: fetch failed
```

### 20.6 typecheck 复验

执行：

```bash
cd backend
pnpm typecheck
```

结果：

- 未通过。
- 命令在 pnpm 自动依赖补齐阶段失败。

### 20.7 lint 复验

执行：

```bash
cd backend
pnpm lint
```

结果：

- 未通过。
- 命令在 pnpm 自动依赖补齐阶段失败。

### 20.8 test 复验

执行：

```bash
cd backend
pnpm test
```

结果：

- 未通过。
- 命令在 pnpm 自动依赖补齐阶段失败。

### 20.9 是否完成最小修复

本次没有进行新的代码修复。

原因：

- 当前阻塞不是 TypeScript、lint 或 test 暴露出的代码错误。
- 当前阻塞发生在 Prisma 依赖安装和 pnpm 自动依赖补齐阶段。
- 因依赖缺失，无法进入真实编译、类型检查、lint 或测试执行。

### 20.10 当前仍未通过的验收项

仍未完成：

- 正确安装 Prisma 和 `@prisma/client`
- 更新包含 Prisma 的 `backend/pnpm-lock.yaml`
- 生成 Prisma Client
- 运行 `pnpm build`
- 运行 `pnpm typecheck`
- 运行 `pnpm lint`
- 运行 `pnpm test`
- 验证未配置 `DATABASE_URL` 时后端基础应用可启动

### 20.11 下一步阻塞解除条件

需要满足以下任一条件：

1. 当前环境恢复访问 `https://registry.npmjs.org/`。
2. 提供公司内网 npm registry。
3. 明确授权使用可信 npm 镜像。

然后在 `backend/` 目录重新执行：

```bash
pnpm install
pnpm db:generate
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

本次仍未新增任何业务 Entity、业务表或业务 API。

## 21. 本机运行复验与最小修复记录（2026-07-14）

### 21.1 当前本机前提

用户确认本机已完成：

- `pnpm install` 通过
- Prisma 构建脚本审批通过
- `pnpm db:generate` 通过
- Prisma Client v6.19.3 已生成
- `pnpm build` 通过
- `pnpm typecheck` 通过
- `pnpm lint` 通过
- `pnpm test` 通过，8 个测试套件、11 个测试

本次继续执行阶段 5 的运行复验与最小修复，未进入阶段 6。

### 21.2 启动失败原因

执行：

```bash
cd backend
pnpm start:dev
```

启动时报错：

```text
UnknownExportException:
Nest cannot export a provider/module that is not a part of the currently processed module
(BackendInfrastructureModule).

错误对象：BackendLoggerService
```

原因：

- `BackendLoggerService` 是 `BackendLoggerModule` 的 provider。
- `BackendInfrastructureModule` 通过 `imports` 引入了 `BackendLoggerModule`。
- 但 `BackendInfrastructureModule` 直接在 `exports` 中导出了 `BackendLoggerService`。
- NestJS 要求当前模块只能导出：
  - 本模块自己的 provider；
  - 或被 imports 的模块本身。

因此直接导出 `BackendLoggerService` 会触发 `UnknownExportException`。

### 21.3 实际修复文件

修复文件：

- `backend/src/infrastructure/backend-infrastructure.module.ts`

### 21.4 Module providers/imports/exports 修正内容

修复前：

```ts
@Module({
  imports: [BackendConfigModule, BackendLoggerModule, DatabaseModule],
  exports: [BackendConfigModule, BackendLoggerService, DatabaseModule],
})
export class BackendInfrastructureModule {}
```

修复后：

```ts
@Module({
  imports: [BackendConfigModule, BackendLoggerModule, DatabaseModule],
  exports: [BackendConfigModule, BackendLoggerModule, DatabaseModule],
})
export class BackendInfrastructureModule {}
```

说明：

- 不重复实例化 `BackendLoggerService`。
- 保留 `BackendLoggerModule` 作为 Logger Provider 的声明和导出位置。
- `BackendInfrastructureModule` 只重新导出已 import 的 `BackendLoggerModule`。
- Logger 对外使用方式不变，仍通过 `app.get(BackendLoggerService)` 获取。

### 21.5 build 结果

执行：

```bash
cd backend
pnpm build
```

结果：

- 通过。

### 21.6 typecheck 结果

执行：

```bash
cd backend
pnpm typecheck
```

结果：

- 通过。

### 21.7 lint 结果

执行：

```bash
cd backend
pnpm lint
```

结果：

- 通过。

### 21.8 test 结果

执行：

```bash
cd backend
pnpm test
```

结果：

- 通过。
- `Test Suites: 8 passed, 8 total`
- `Tests: 11 passed, 11 total`

### 21.9 旧端口进程检查结果

执行：

```bash
lsof -i :3000
```

发现：

```text
node PID 33405 LISTEN *:3000
```

进一步检查：

```bash
lsof -p 33405
```

确认：

- cwd 为当前项目 `backend`
- 进程加载了当前项目下的 Prisma Client

因此该进程可以判断为本项目旧 Node/Nest 进程。

尝试结束：

```bash
kill 33405
```

结果：

```text
operation not permitted
```

当前 Codex 沙箱无权限结束该旧进程。

### 21.10 新进程启动结果

执行：

```bash
cd backend
pnpm start:dev
```

结果：

- 编译成功。
- `UnknownExportException` 已消失。
- 模块初始化成功。
- 路由映射成功：
  - `/health`
  - `/api/v1/system/ping`
  - `/api/v1/system/pagination-demo`
- 未配置 `DATABASE_URL` 时，数据库连接按设计跳过：

```text
DATABASE_URL is not configured. Database connection is skipped.
```

启动日志出现：

```text
Nest application successfully started
```

随后监听端口失败：

```text
listen EPERM: operation not permitted 0.0.0.0:3000
```

说明：

- 当前 Codex 沙箱不允许本次新进程监听端口。
- 旧的 3000 端口进程也无法由当前沙箱结束。
- 本次 `start:dev` watch 进程已通过 Ctrl+C 关闭，未留下本次新启动进程。

### 21.11 /health 实际响应

执行：

```bash
curl -i http://localhost:3000/health
```

结果：

```text
curl: (7) Failed to connect to localhost port 3000
```

原因：

- 当前沙箱无法连接到 3000 上的旧监听进程。
- 新进程因监听权限失败未能提供服务。

因此本次未获得 `/health` 的实际 HTTP 响应。

### 21.12 /api/v1/system/ping 实际响应

执行：

```bash
curl -i http://localhost:3000/api/v1/system/ping
```

结果：

```text
curl: (7) Failed to connect to localhost port 3000
```

原因同上。

因此本次未获得 `/api/v1/system/ping` 的实际 HTTP 响应。

### 21.13 阶段 5 是否最终通过验收

阶段 5 代码级验收：

- 通过。

已通过：

- Prisma Client 已由用户本机生成
- `pnpm build`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `UnknownExportException` 已修复
- 未配置 `DATABASE_URL` 时，启动流程按设计跳过数据库连接
- 未新增业务 Entity
- 未修改前端

运行级 HTTP 验收：

- 未完全通过。

未完成原因：

- 当前沙箱无法结束旧 3000 端口进程。
- 当前沙箱不允许新进程监听 `0.0.0.0:3000`。
- 当前沙箱无法通过 curl 连接到 3000。

需要在可控制端口进程的本机终端中执行：

```bash
cd backend
pnpm start:dev
curl -i http://localhost:3000/health
curl -i http://localhost:3000/api/v1/system/ping
```

确认 HTTP 级验收。
