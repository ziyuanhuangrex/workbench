# API 基础规范

日期：2026-07-14

## 1. API 基础路径

后端业务 API 使用统一前缀：

```text
/api/v1
```

该值来自后端配置 `API_PREFIX`，通过 `AppConfigService.server.apiPrefix` 读取。

## 2. 健康检查例外路径

健康检查路径保持：

```text
GET /health
```

健康检查不进入 `/api/v1` 前缀，也不被统一成功响应包装。

健康检查可以返回 `x-request-id` 响应头。

## 3. 请求 ID 规则

每个请求都会获得请求 ID。

规则：

1. 优先读取请求头 `x-request-id`。
2. 如果请求头不存在，则使用 Node.js 标准能力 `crypto.randomUUID()` 生成。
3. 外部传入的请求 ID 必须满足最小格式校验：
   - 非空
   - 不超过 128 个字符
   - 仅允许字母、数字、`.`、`_`、`:`、`-`
4. 非法请求 ID 会被替换为后端生成的新请求 ID。
5. 请求 ID 写入请求上下文，不使用全局变量。
6. 响应头返回 `x-request-id`。
7. 成功响应和错误响应 body 均包含 `requestId`。

## 4. 统一成功响应结构

`/api/v1` 下的业务接口默认使用统一成功响应：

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

- Controller 只返回业务数据。
- `SuccessResponseInterceptor` 负责包装成功响应。
- `data` 保存 Controller 原始返回值。
- `timestamp` 使用 ISO 8601。
- `204 No Content` 不强制返回 JSON body。
- `GET /health` 不包装。

可通过 `ApiSuccess` 装饰器为具体接口设置成功 `code` 或 `message`。

## 5. 统一错误响应结构

错误响应统一为：

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "details": [],
  "requestId": "request-id",
  "timestamp": "2026-07-14T00:00:00.000Z",
  "path": "/api/v1/example"
}
```

说明：

- `success` 固定为 `false`。
- `code` 使用稳定业务错误码。
- `message` 是对外可理解提示。
- `details` 仅在必要时返回。
- `path` 只包含请求路径。
- 不向客户端返回 stack trace。
- 不向客户端返回本地文件路径、环境变量、数据库错误原文或内部 SDK 错误原文。

## 6. HTTP 状态码与错误码关系

当前映射：

| HTTP 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` 或 `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT` |
| 429 | `TOO_MANY_REQUESTS` |
| 500 | `INTERNAL_ERROR` |
| 503 | `SERVICE_UNAVAILABLE` |

参数校验错误由 `ValidationPipe` 转换为 `BusinessException`，错误码为 `VALIDATION_ERROR`。

## 7. 业务错误码命名规则

错误码集中定义在：

```text
backend/src/common/constants/error-codes.ts
```

当前稳定错误码：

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

未来业务错误码建议使用命名空间风格，例如：

- `USER_NOT_FOUND`
- `PACKAGE_NOT_FOUND`
- `FILE_VERSION_CONFLICT`

不得将 HTTP 状态码直接作为业务错误码。

## 8. 参数校验规则

全局 `ValidationPipe` 配置：

```text
whitelist: true
forbidNonWhitelisted: true
transform: true
```

规则：

- DTO 未声明字段会被拒绝。
- 查询字符串可按 DTO 声明转换为数字。
- 校验失败统一返回 `VALIDATION_ERROR`。
- 校验错误会整理为稳定、简洁的 `details`。

## 9. 分页参数规则

通用分页 DTO：

```text
PageQueryDto
```

支持：

- `page`
- `pageSize`

默认值：

- `page = 1`
- `pageSize = 20`

限制：

- `page >= 1`
- `1 <= pageSize <= 100`

## 10. 分页响应结构

分页响应放在统一成功响应的 `data` 中：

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

规则：

- `total = 0` 时，`totalPages = 0`。
- 不返回数据库内部 offset。
- 当前仅定义 API 契约，不实现数据库分页。

## 11. 排序参数规则

通用排序 DTO：

```text
SortQueryDto
```

支持：

- `sortBy`
- `sortOrder`

`sortOrder` 可选：

- `asc`
- `desc`

默认：

- `sortOrder = desc`

安全要求：

- 通用 DTO 只校验格式。
- 具体业务模块必须提供 `sortBy` 字段白名单。
- 不允许将客户端传入的 `sortBy` 原样拼接到 SQL。
- 当前阶段不实现 SQL、ORM 排序或动态查询引擎。

## 12. 请求日志字段

请求日志由 `RequestLoggingInterceptor` 输出。

当前记录：

- `requestId`
- `method`
- `path`
- `statusCode`
- `durationMs`

当前不记录：

- Authorization
- Cookie
- 请求 body
- 密码
- Token
- AccessKey
- SecretKey
- 文件内容
- SSO 票据

日志使用 `BackendLoggerService`，底层为 Nest 内置 Logger。

## 13. 敏感信息禁止记录规则

任何请求日志、错误响应和服务端日志增强都不得记录：

- 完整 Authorization 请求头
- Cookie
- 密码
- Token
- AccessKey
- SecretKey
- SSO 票据
- 文件上传内容
- 完整请求 body

## 14. Controller 返回值规范

Controller 应返回原始业务数据。

不要在 Controller 中手动包装：

- `success`
- `code`
- `message`
- `requestId`
- `timestamp`

统一包装由 `SuccessResponseInterceptor` 完成。

## 15. 业务模块抛异常规范

业务模块未来应使用：

```text
BusinessException
```

必须提供：

- HTTP 状态码
- 稳定业务错误码
- 对外 message

可选：

- `details`
- `logContext`

不要为每个 HTTP 状态码创建复杂异常继承树。

## 16. 204 响应处理规则

如果 Controller 或框架将状态码设为 `204 No Content`，统一成功响应拦截器不会强制生成 JSON body。

## 17. 未来 API 模块必须遵循的规则

未来用户、产品、知识包、文件等模块必须遵循：

1. 使用 `/api/v1` 前缀。
2. Controller 返回原始业务数据。
3. 使用 DTO + ValidationPipe 校验入参。
4. 使用 `BusinessException` 抛出可预期业务错误。
5. 使用集中错误码。
6. 分页使用 `PageQueryDto` 和分页响应结构。
7. 排序字段必须由业务模块提供白名单。
8. 不在业务模块中读取 `process.env`。
9. 不在业务模块中自定义另一套响应结构。
10. 不在请求日志中记录敏感信息。
