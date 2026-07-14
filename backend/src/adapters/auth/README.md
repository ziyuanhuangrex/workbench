# Auth Adapter

未来用于承载百度 SSO、内网网关身份透传、服务间身份校验等认证适配逻辑。

阶段 3 不实现：

- 登录
- Session
- JWT
- Passport
- 百度 SSO

后续接入时，业务模块应依赖认证抽象能力，而不是直接耦合某个具体平台 SDK。
