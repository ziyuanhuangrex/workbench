# Common API Foundation

跨模块通用 API 基础能力目录。

当前包含：

- `constants`：稳定错误码
- `decorators`：API 成功响应元数据
- `dto`：分页、排序等通用查询 DTO
- `exceptions`：业务异常
- `filters`：全局异常过滤器
- `interceptors`：统一成功响应、请求日志
- `middleware`：请求 ID
- `response`：统一响应与分页响应结构
- `types`：请求类型扩展
- `utils`：无状态工具函数

本目录不得放置用户、产品、知识包、文件等业务模块代码。
