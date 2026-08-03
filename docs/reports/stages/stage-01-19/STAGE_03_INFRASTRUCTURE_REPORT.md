# 企业知识工作台后端开发阶段 3：配置体系与外部能力适配层报告

日期：2026-07-14

## 1. 本阶段目标

本阶段目标是为后端未来业务模块建立统一基础设施，包括：

- 统一配置体系
- 启动期配置校验
- 配置职责分层
- 统一 `AppConfigService`
- 外部能力 Adapter 边界
- 基础 Infrastructure Module
- 统一 Logger 入口
- Exception Filter 与 Response 目录预留

本阶段没有开发任何业务模块。

## 2. Config 结构说明

配置入口仍位于：

- `backend/src/config/backend-config.module.ts`
- `backend/src/config/configuration.ts`
- `backend/src/config/app-config.service.ts`

配置已按职责拆分为：

- `backend/src/config/application/application.config.ts`
  - `NODE_ENV`
  - `SERVICE_NAME`
  - `SERVICE_VERSION`
- `backend/src/config/server/server.config.ts`
  - `PORT`
  - `API_PREFIX`
- `backend/src/config/cors/cors.config.ts`
  - `CORS_ORIGINS`
- `backend/src/config/logging/logging.config.ts`
  - `LOG_LEVEL`

聚合配置仍由 `configuration()` 完成。`process.env` 只在 `configuration.ts` 中集中读取，其它模块不直接读取环境变量。

## 3. Config 校验方式

新增：

- `backend/src/config/config-validation.ts`

通过 NestJS `ConfigModule.forRoot({ validate })` 在启动期校验环境变量。

当前校验内容：

- `NODE_ENV` 必须为非空字符串
- `SERVICE_NAME` 必须为非空字符串
- `SERVICE_VERSION` 必须为非空字符串
- `PORT` 必须为 `1-65535` 之间的整数
- `API_PREFIX` 必须为非空字符串
- `CORS_ORIGINS` 必须是有效字符串列表
- `LOG_LEVEL` 必须是 `error | warn | log | debug | verbose`

本阶段未引入 Joi、Zod、class-validator 等额外依赖。

## 4. AppConfigService 职责

`backend/src/config/app-config.service.ts` 是后端统一配置读取入口。

当前提供：

- `app`
  - 兼容既有健康检查和测试代码的聚合配置
- `application`
  - 应用名称、版本、运行环境
- `server`
  - 端口、API 前缀
- `cors`
  - 允许访问来源
- `logging`
  - 日志级别

未来数据库、SSO、对象存储、日志平台配置应继续通过 `AppConfigService` 扩展，不应在业务模块中直接访问 `process.env`。

## 5. Adapter 目录说明

当前 Adapter 边界：

- `backend/src/adapters/auth/README.md`
  - 未来承载百度 SSO、内网网关身份透传等认证适配
- `backend/src/adapters/database/README.md`
  - 未来承载企业数据库、连接池、事务、迁移能力
- `backend/src/adapters/storage/README.md`
  - 未来承载对象存储、临时上传凭证、下载授权、预览地址签发
- `backend/src/adapters/logging/README.md`
  - 未来承载内部日志平台、审计日志、链路追踪

本阶段仅保留职责说明，没有实现真实外部能力。

## 6. Infrastructure Module 职责

新增：

- `backend/src/infrastructure/backend-infrastructure.module.ts`
- `backend/src/infrastructure/README.md`

当前职责：

- 导入全局配置模块
- 注册统一 Logger Provider
- 为未来公共 Provider 预留基础设施入口

当前未注册任何业务 Service。

## 7. Logger 方案

新增：

- `backend/src/infrastructure/logger/backend-logger.service.ts`

方案：

- 使用 NestJS 内置 `Logger`
- 不引入 Winston、Pino、Log4js 等第三方日志库
- 通过 `LOG_LEVEL` 映射 Nest 日志级别
- `main.ts` 中统一使用 `BackendLoggerService`

未来如需接入内部日志平台，应从该统一入口演进。

## 8. Exception 预留情况

新增：

- `backend/src/filters/README.md`

当前仅预留目录和职责说明。

本阶段未实现全局 Exception Filter，避免提前定义 API 错误结构。

## 9. Response 预留情况

新增：

- `backend/src/response/README.md`

当前仅预留目录和职责说明。

本阶段未实现统一返回结构，避免提前约束后续 REST API 设计。

## 10. 创建文件

本阶段新增：

- `backend/src/config/config-reader.ts`
- `backend/src/config/config-validation.ts`
- `backend/src/config/application/application.config.ts`
- `backend/src/config/server/server.config.ts`
- `backend/src/config/cors/cors.config.ts`
- `backend/src/config/logging/logging.config.ts`
- `backend/src/infrastructure/README.md`
- `backend/src/infrastructure/backend-infrastructure.module.ts`
- `backend/src/infrastructure/logger/backend-logger.service.ts`
- `backend/src/filters/README.md`
- `backend/src/response/README.md`
- `docs/reports/stages/stage-01-19/STAGE_03_INFRASTRUCTURE_REPORT.md`

## 11. 修改文件

本阶段修改：

- `backend/src/config/configuration.ts`
- `backend/src/config/backend-config.module.ts`
- `backend/src/config/app-config.service.ts`
- `backend/src/app.module.ts`
- `backend/src/main.ts`
- `backend/.env.example`
- `backend/README.md`
- `backend/src/modules/health/health.service.spec.ts`
- `backend/src/adapters/auth/README.md`
- `backend/src/adapters/database/README.md`
- `backend/src/adapters/storage/README.md`
- `backend/src/adapters/logging/README.md`

## 12. 新增依赖

无。

本阶段未安装任何新依赖。

未新增：

- ORM
- 数据库驱动
- Redis
- JWT
- Passport
- Swagger
- 对象存储 SDK
- 百度 SDK
- 消息队列
- Elasticsearch

## 13. 是否修改前端

否。

本阶段未修改任何前端业务代码、UI、Repository、Service 或 Vercel 部署配置。

前端回归构建：

```bash
pnpm run build
```

结果：通过。

## 14. 是否新增业务模块

否。

未新增：

- User
- Role
- Permission
- Product
- Package
- File
- Search

当前业务模块仍只有阶段 2 创建的 `health`。

## 15. 是否新增数据库能力

否。

未新增数据库连接、ORM、数据库驱动、迁移脚本或实体。

## 16. 是否新增认证能力

否。

未新增登录、JWT、Passport、Session、百度 SSO 或权限逻辑。

## 17. 是否新增对象存储能力

否。

未新增对象存储 SDK、上传、下载、预览或签名 URL 能力。

## 18. 当前架构图

```text
main.ts
  |
  v
AppModule
  |
  +-- BackendInfrastructureModule
  |     |
  |     +-- BackendConfigModule
  |     |     |
  |     |     +-- ConfigModule
  |     |     +-- AppConfigService
  |     |
  |     +-- BackendLoggerService
  |
  +-- HealthModule

src/config
  |
  +-- application
  +-- server
  +-- cors
  +-- logging

src/adapters
  |
  +-- auth      未来百度 SSO / 网关身份
  +-- database  未来企业数据库
  +-- storage   未来对象存储
  +-- logging   未来内部日志平台

src/filters   未来异常边界
src/response  未来统一响应结构
```

## 19. 验证结果

后端 registry 检查：

```bash
cd backend
pnpm config get registry
```

结果：

- 当前 registry 为 `https://registry.npmjs.org/`
- 未切换任何第三方镜像

已执行：

```bash
pnpm run build
```

前端构建通过。

已尝试：

```bash
cd backend
pnpm typecheck
pnpm build
```

结果：

- 未进入真正的 TypeScript / NestJS 编译阶段。
- pnpm 在执行脚本前尝试补齐后端依赖。
- 当前环境仍无法访问官方 npm registry。
- 典型错误：`ERR_PNPM_META_FETCH_FAIL`、`ENOTFOUND registry.npmjs.org`。

因此当前无法实际验证：

- `backend` 启动
- `GET /health` 实际响应
- 后端 build/typecheck/lint/test/e2e

本阶段未继续重复执行 `pnpm lint`、`pnpm test`、`pnpm test:e2e` 的完整等待流程，原因是 `pnpm typecheck` 和 `pnpm build` 已经在脚本执行前被同一个依赖安装步骤阻断，错误与阶段 2 记录一致。

该阻塞与阶段 2 一致，原因是依赖安装环境不可用，而不是本阶段新增业务能力导致。

## 20. 下一阶段建议

进入阶段 4 前建议先处理：

1. 恢复官方 npm registry 访问，或提供公司内网 npm registry。
2. 生成 `backend/pnpm-lock.yaml`。
3. 完成 `pnpm build`、`pnpm typecheck`、`pnpm lint`、`pnpm test`、`pnpm test:e2e`。
4. 实际启动后端并验证 `GET /health`。

阶段 4 可考虑：

- API 统一异常边界
- API 统一返回结构
- 请求日志与请求 ID
- REST API 基础规范

仍不建议在依赖安装和健康检查未通过前进入数据库、认证或文件业务开发。
