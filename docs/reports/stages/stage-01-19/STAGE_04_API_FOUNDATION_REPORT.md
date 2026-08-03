# 企业知识工作台后端开发阶段 4：API 基础规范与通用请求处理报告

日期：2026-07-14

## 1. 本阶段目标

本阶段建立后续 RESTful API 复用的基础规范：

- 请求 ID
- 统一成功响应
- 统一错误响应
- 稳定业务错误码
- `BusinessException`
- 全局异常过滤器
- 全局 ValidationPipe
- 通用分页 DTO
- 通用排序 DTO
- 分页响应结构
- 请求日志
- API 基础规范文档
- 基础验证用 system 示例接口

本阶段未开发真实业务模块。

## 2. 最终目录结构

```text
backend/src/common/
  constants/
  decorators/
  dto/
  exceptions/
  filters/
  interceptors/
  middleware/
  response/
  types/
  utils/

backend/src/modules/
  health/
  system/
```

阶段 3 根级 `src/filters`、`src/response` 的 README 已迁移到 `src/common/filters`、`src/common/response`，避免职责重复。

## 3. 请求 ID 实现方式

实现文件：

- `backend/src/common/utils/request-id.util.ts`
- `backend/src/common/middleware/request-id.middleware.ts`

规则：

- 优先继承合法 `x-request-id`
- 非法或缺失时用 `crypto.randomUUID()` 生成
- 写入 `request.requestId`
- 响应头返回 `x-request-id`
- 不使用全局变量

合法外部 requestId 规则：

- 非空
- 不超过 128 字符
- 仅允许字母、数字、`.`、`_`、`:`、`-`

## 4. 统一成功响应实现方式

实现文件：

- `backend/src/common/interceptors/success-response.interceptor.ts`
- `backend/src/common/decorators/api-success.decorator.ts`
- `backend/src/common/response/api-response.ts`

响应结构：

```json
{
  "success": true,
  "code": "SUCCESS",
  "message": "OK",
  "data": {},
  "requestId": "request-id",
  "timestamp": "2026-07-14T00:00:00.000Z"
}
```

说明：

- Controller 不手动包装响应
- `GET /health` 不包装
- `204 No Content` 不强制返回 JSON body
- 支持 `ApiSuccess` 装饰器覆盖成功 code/message

## 5. 统一错误响应实现方式

实现文件：

- `backend/src/common/filters/global-exception.filter.ts`
- `backend/src/common/response/api-response.ts`

响应结构：

```json
{
  "success": false,
  "code": "INTERNAL_ERROR",
  "message": "Internal server error",
  "requestId": "request-id",
  "timestamp": "2026-07-14T00:00:00.000Z",
  "path": "/api/v1/example"
}
```

安全规则：

- 不返回 stack
- 不返回本地路径
- 不返回环境变量
- 不返回数据库或内部 SDK 原始错误
- 未知异常只返回通用提示

## 6. 错误码列表

定义文件：

- `backend/src/common/constants/error-codes.ts`

当前错误码：

- `SUCCESS`
- `BAD_REQUEST`
- `VALIDATION_ERROR`
- `UNAUTHORIZED`
- `FORBIDDEN`
- `NOT_FOUND`
- `CONFLICT`
- `VERSION_CONFLICT`
- `TOO_MANY_REQUESTS`
- `INTERNAL_ERROR`
- `SERVICE_UNAVAILABLE`

## 7. BusinessException 设计

实现文件：

- `backend/src/common/exceptions/business.exception.ts`

支持：

- HTTP 状态码
- 业务错误码
- 对外 message
- 可选 details
- 可选 logContext

本阶段未创建复杂异常继承树。

## 8. 全局异常过滤器规则

`GlobalExceptionFilter` 处理：

- `BusinessException`
- NestJS `HttpException`
- ValidationPipe 产生的业务异常
- 未知异常

未知异常：

- HTTP 500
- `INTERNAL_ERROR`
- 对外 message 为 `Internal server error`
- 原始异常仅写服务端日志

## 9. ValidationPipe 配置

配置位置：

- `backend/src/bootstrap.ts`

配置：

- `whitelist: true`
- `forbidNonWhitelisted: true`
- `transform: true`

校验错误通过 `exceptionFactory` 转换为：

- HTTP 400
- `VALIDATION_ERROR`
- `Request validation failed`
- 稳定 `details`

新增依赖：

- `class-validator`
- `class-transformer`

## 10. 分页 DTO 规则

实现文件：

- `backend/src/common/dto/page-query.dto.ts`

规则：

- `page` 默认 `1`
- `pageSize` 默认 `20`
- `page >= 1`
- `1 <= pageSize <= 100`
- 查询字符串转换为数字

## 11. 排序 DTO 规则

实现文件：

- `backend/src/common/dto/sort-query.dto.ts`

规则：

- `sortBy` 可选字符串
- `sortOrder` 可选 `asc | desc`
- 默认 `desc`

安全约束：

- 未来业务模块必须为 `sortBy` 提供白名单
- 不允许把 `sortBy` 原样拼接到 SQL
- 本阶段不实现 SQL、ORM 或动态查询引擎

## 12. 请求日志实现方式

实现文件：

- `backend/src/common/interceptors/request-logging.interceptor.ts`

记录字段：

- requestId
- method
- path
- statusCode
- durationMs

不记录：

- Authorization
- Cookie
- 请求 body
- Token
- AccessKey
- SecretKey
- 文件内容
- SSO 票据

日志使用 `BackendLoggerService`，未引入 Pino、Winston、Morgan。

## 13. 健康检查例外处理

`GET /health` 保持：

- 路径不变
- 不进入 `/api/v1`
- 不被统一成功响应包装
- 原响应字段不变
- 可带 `x-request-id` 响应头

## 14. 示例接口说明

新增验证用模块：

- `backend/src/modules/system/system.module.ts`
- `backend/src/modules/system/system.controller.ts`

接口：

- `GET /api/v1/system/ping`
- `GET /api/v1/system/pagination-demo`

该模块仅用于 API 基础能力验证，不是正式业务模块。

未知异常测试通过 e2e 测试中的测试 Controller 验证，未放入正式 system 模块。

## 15. 创建文件

- `backend/src/bootstrap.ts`
- `backend/src/common/constants/error-codes.ts`
- `backend/src/common/decorators/api-success.decorator.ts`
- `backend/src/common/dto/page-query.dto.ts`
- `backend/src/common/dto/sort-query.dto.ts`
- `backend/src/common/dto/pagination-demo-query.dto.ts`
- `backend/src/common/exceptions/business.exception.ts`
- `backend/src/common/exceptions/business.exception.spec.ts`
- `backend/src/common/filters/README.md`
- `backend/src/common/filters/global-exception.filter.ts`
- `backend/src/common/filters/global-exception.filter.spec.ts`
- `backend/src/common/interceptors/request-logging.interceptor.ts`
- `backend/src/common/interceptors/success-response.interceptor.ts`
- `backend/src/common/interceptors/success-response.interceptor.spec.ts`
- `backend/src/common/middleware/request-id.middleware.ts`
- `backend/src/common/response/README.md`
- `backend/src/common/response/api-response.ts`
- `backend/src/common/response/pagination.ts`
- `backend/src/common/response/pagination.spec.ts`
- `backend/src/common/types/request-with-id.ts`
- `backend/src/common/utils/request-id.util.ts`
- `backend/src/common/utils/request-id.util.spec.ts`
- `backend/src/common/utils/validation-error.util.ts`
- `backend/src/common/utils/validation-error.util.spec.ts`
- `backend/src/modules/system/system.controller.ts`
- `backend/src/modules/system/system.module.ts`
- `docs/backend/API_FOUNDATION_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_04_API_FOUNDATION_REPORT.md`

## 16. 修改文件

- `backend/package.json`
- `backend/src/app.module.ts`
- `backend/src/main.ts`
- `backend/src/common/README.md`
- `backend/test/health.e2e-spec.ts`

## 17. 删除或迁移文件

已迁移并删除：

- `backend/src/filters/README.md`
- `backend/src/response/README.md`

说明内容迁移至：

- `backend/src/common/filters/README.md`
- `backend/src/common/response/README.md`

## 18. 新增依赖及用途

新增于 `backend/package.json`：

- `class-validator`
  - DTO 参数校验
- `class-transformer`
  - 查询参数类型转换

这两项是阶段 4 明确允许的依赖。

未新增：

- ORM
- 数据库驱动
- JWT
- Passport
- Swagger
- Redis
- 对象存储 SDK
- Pino / Winston / Morgan

## 19. 是否修改前端

否。

## 20. 是否新增业务模块

否。

仅新增 `system` API 基础验证模块，不承载正式业务。

## 21. 是否新增数据库能力

否。

## 22. 是否新增认证能力

否。

## 23. 是否新增对象存储能力

否。

## 24. 安全检查结果

已检查：

- 错误响应不包含 stack
- 错误响应不包含本地路径
- 错误响应不包含环境变量
- 请求日志不记录 Authorization
- 请求日志不记录 Cookie
- 请求日志不记录请求 body
- 未新增真实密钥
- 未新增数据库密码
- 未新增 AccessKey
- 未新增 SecretKey
- 未新增 SSO 密钥
- 后端配置未使用 `VITE_`
- 未依赖 Vercel Serverless Function
- 未依赖 Vercel KV
- 未依赖 Vercel Blob

`process.env` 仍只在 `backend/src/config/configuration.ts` 统一读取。

## 25. 实际执行的命令

已执行：

```bash
cd backend
pnpm config get registry
pnpm install
```

```bash
pnpm run build
```

## 26. build 结果

后端 `pnpm build` 未执行。

原因：

- `pnpm install` 未成功
- 后端依赖不可用

## 27. typecheck 结果

后端 `pnpm typecheck` 未执行。

原因同上。

## 28. lint 结果

后端 `pnpm lint` 未执行。

原因同上。

## 29. 单元测试结果

后端 `pnpm test` 未执行。

原因同上。

已新增单元测试文件，待依赖安装后运行。

## 30. e2e 测试结果

后端 `pnpm test:e2e` 未执行。

原因同上。

已更新 e2e 测试文件，待依赖安装后运行。

## 31. 健康检查实际响应

未获得实际响应。

原因：

- 当前环境无法安装后端依赖，后端服务无法启动。

## 32. 成功响应实际示例

未获得实际响应。

预期由 `GET /api/v1/system/ping` 返回：

```json
{
  "success": true,
  "code": "SUCCESS",
  "message": "OK",
  "data": {
    "message": "pong"
  },
  "requestId": "request-id",
  "timestamp": "2026-07-14T00:00:00.000Z"
}
```

该示例来自实现结构，尚未在当前环境实际运行验证。

## 33. 错误响应实际示例

未获得实际响应。

预期非法分页参数返回：

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "details": [],
  "requestId": "request-id",
  "timestamp": "2026-07-14T00:00:00.000Z",
  "path": "/api/v1/system/pagination-demo"
}
```

该示例来自实现结构，尚未在当前环境实际运行验证。

## 34. 前端构建结果

命令：

```bash
pnpm run build
```

结果：通过。

## 35. 网络或环境阻塞项

当前 registry：

```text
https://registry.npmjs.org/
```

`pnpm install` 失败：

```text
ERR_PNPM_META_FETCH_FAIL
ENOTFOUND registry.npmjs.org
```

本次未切换镜像。

`backend/pnpm-lock.yaml` 未生成。

## 36. 下一阶段开始前需要确认的事项

进入下一阶段前建议先确认：

1. 恢复官方 npm registry 访问，或提供公司内网 npm registry。
2. 完成后端依赖安装。
3. 生成 `backend/pnpm-lock.yaml`。
4. 实际运行：
   - `pnpm build`
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm test`
   - `pnpm test:e2e`
5. 实际启动后端并验证：
   - `GET /health`
   - `GET /api/v1/system/ping`
   - `GET /api/v1/system/pagination-demo?page=1&pageSize=20`

不建议在以上验证完成前进入数据库、认证、文件上传等阶段。

## 37. 本机运行复验与修复结果（2026-07-14）

### 37.1 当前前提

用户已在本机完成：

- `pnpm install`
- `pnpm approve-builds`
- `backend/pnpm-lock.yaml` 生成

本次复验基于已安装依赖继续执行阶段 4 的最小修复与验证。

### 37.2 修复文件

本次修复：

- `backend/src/config/config-validation.ts`
- `backend/src/infrastructure/logger/backend-logger.service.ts`
- `backend/src/app.module.ts`
- `backend/src/bootstrap.ts`

### 37.3 修复原因

1. `backend/src/config/config-validation.ts`

   `pnpm build` 暴露 TypeScript 严格模式错误：

   ```text
   TS18046: 'value' is of type 'unknown'
   ```

   原因是 `requirePort(value: unknown)` 中直接对 `unknown` 执行范围比较。

2. `backend/src/infrastructure/logger/backend-logger.service.ts`

   `pnpm test:e2e` 暴露 NestJS 11 兼容问题：

   ```text
   Using the "extends Logger" instruction is not allowed in Nest v9.
   Please, use "extends ConsoleLogger" instead.
   ```

3. `backend/src/app.module.ts`、`backend/src/bootstrap.ts`

   启动日志暴露 NestJS 11 对 `forRoutes('*')` 的旧通配符警告。为避免旧路由通配符转换警告，将请求 ID 中间件改为在 `configureApp()` 中全局挂载。

### 37.4 实际修改内容

1. `requirePort` 先进行类型收窄：

   - `number` 直接使用
   - `string` 转换为 `Number(value)`
   - 其它类型视为 `NaN`

   然后再校验：

   - 必须是整数
   - 必须在 `1-65535` 范围内

   未使用 `as any`、`@ts-ignore`，未关闭 strict。

2. `BackendLoggerService` 从继承 `Logger` 改为继承 `ConsoleLogger`，保持统一 Logger 入口不变。

3. 请求 ID 中间件从 `AppModule.configure(...forRoutes('*'))` 移到 `configureApp()` 中通过 `app.use(...)` 全局挂载，避免 NestJS 11 通配符路由警告。

### 37.5 build 结果

命令：

```bash
cd backend
pnpm build
```

结果：

- 通过。

### 37.6 typecheck 结果

命令：

```bash
cd backend
pnpm typecheck
```

结果：

- 通过。

### 37.7 lint 结果

命令：

```bash
cd backend
pnpm lint
```

结果：

- 通过。

### 37.8 单元测试结果

命令：

```bash
cd backend
pnpm test
```

结果：

- 通过。
- `Test Suites: 7 passed, 7 total`
- `Tests: 10 passed, 10 total`

### 37.9 e2e 结果

命令：

```bash
cd backend
pnpm test:e2e
```

结果：

- 未通过。
- Nest 应用初始化、模块加载和路由映射已完成。
- 失败发生在 Supertest 尝试监听临时 HTTP 端口时。

错误：

```text
listen EPERM: operation not permitted 0.0.0.0
TypeError: Cannot read properties of null (reading 'port')
```

补充验证：

- 当前 Codex 沙箱中，最小 Node HTTP 服务监听 `127.0.0.1` 也返回 `EPERM`。
- 因此该失败属于当前执行环境禁止监听端口，不是业务断言失败。
- 未删除测试、未跳过测试、未降低校验要求。

### 37.10 后端启动结果

命令：

```bash
cd backend
pnpm start
```

结果：

- Nest 应用完成模块初始化。
- 路由已映射：
  - `/health`
  - `/api/v1/system/ping`
  - `/api/v1/system/pagination-demo`
- 启动监听端口时失败。

错误：

```text
listen EPERM: operation not permitted 0.0.0.0:3000
```

说明：

- 当前环境不允许进程监听端口。
- 因服务无法监听端口，无法继续执行真实 HTTP 请求验证。

### 37.11 实际接口响应

以下接口因当前环境禁止监听端口，未能获得实际 HTTP 响应：

- `GET /health`
- `GET /api/v1/system/ping`
- `GET /api/v1/system/pagination-demo?page=1&pageSize=20`
- `GET /api/v1/system/pagination-demo?page=0&pageSize=1000`
- `GET /api/v1/not-exist`

已通过测试代码覆盖的预期行为包括：

- `/health` 不被统一成功响应包装
- 合法 `x-request-id` 被继承
- 响应头和响应 body 中 requestId 一致
- 非法分页返回 `VALIDATION_ERROR`
- 404 返回 `NOT_FOUND`
- 未知异常不返回 stack

由于 e2e 在监听端口阶段被沙箱阻断，上述行为尚未在当前环境完成真实 HTTP 层验证。

### 37.12 前端构建结果

命令：

```bash
pnpm run build
```

结果：

- 通过。

### 37.13 是否仍有未完成事项

仍有一项环境级未完成事项：

- 在允许监听本地端口的环境中重新执行 `pnpm test:e2e`，并实际请求：
  - `GET /health`
  - `GET /api/v1/system/ping`
  - `GET /api/v1/system/pagination-demo?page=1&pageSize=20`
  - `GET /api/v1/system/pagination-demo?page=0&pageSize=1000`
  - `GET /api/v1/not-exist`

当前无需进入下一阶段。
