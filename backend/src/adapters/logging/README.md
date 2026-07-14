# Logging Adapter

未来用于承载公司内部日志平台、审计日志、链路追踪、请求关联 ID 等适配逻辑。

阶段 3 统一使用 Nest 内置 Logger，不引入第三方日志依赖。

后续如接入内部日志平台，应从 `src/infrastructure/logger` 的统一入口演进，而不是让业务模块直接依赖具体日志 SDK。
