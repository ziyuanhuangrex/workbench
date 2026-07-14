# 后端技术栈选型建议

阶段：后端开发阶段 2 / 步骤 A

日期：2026-07-14

## 结论摘要

当前仓库尚未包含明确的后端技术栈决策文档，也不存在正在使用的后端工程。因此，本阶段只输出技术选型建议，不创建后端框架代码、不安装后端依赖、不初始化数据库、不实现业务接口。

首选建议：**Node.js + TypeScript + NestJS**。

备选建议：**Java + Spring Boot**。

原因概括：

- 当前前端已经是 JavaScript/React/Vite 项目，Node.js + TypeScript 与前端协作成本最低。
- NestJS 天然支持 Controller / Service / Repository / Module 分层，适合企业知识工作台后续逐阶段演进。
- 未来需要百度 SSO、对象存储、数据库、日志平台、网关等适配层，NestJS 的模块化结构更利于 Codex 按阶段拆分开发。
- 如果公司内网已有成熟 Java 基础设施和统一 Spring Boot 治理体系，则 Spring Boot 可作为企业落地备选。

## 候选方案对比

| 维度 | Node.js + TypeScript + NestJS | Node.js + TypeScript + Fastify/Express | Java + Spring Boot | Python + FastAPI |
| --- | --- | --- | --- | --- |
| 与 React + Vite 协作成本 | 高。语言和类型系统接近，前后端 DTO 容易统一。 | 高。Node 生态一致，但工程约束需自行补齐。 | 中。前后端语言不同，但企业常见。 | 中。API 开发快，但前后端类型复用弱。 |
| 企业内网部署适配能力 | 高。可部署为普通 Node 服务，适配 Nginx/K8s。 | 高。运行形态轻量。 | 很高。企业内网 Java 运维体系通常成熟。 | 高。可用 Uvicorn/Gunicorn 部署。 |
| 分层架构支持 | 很高。Module / Controller / Provider 结构清晰。 | 中。Express/Fastify 本身轻，需要自行制定分层规范。 | 很高。Controller / Service / Repository / Config 成熟。 | 中高。可组织分层，但框架约束较轻。 |
| RESTful API 开发能力 | 很高。装饰器、DTO、Pipe、Interceptor 完整。 | 高。API 开发灵活快速。 | 很高。Spring MVC 体系成熟。 | 很高。OpenAPI 自动生成体验好。 |
| 权限系统开发能力 | 高。Guard / Strategy / Decorator 适合 SSO 和 RBAC。 | 中高。可做，但需要自行搭建约束。 | 很高。Spring Security 成熟但复杂。 | 中高。可做，但大型权限体系需额外规范。 |
| 文件上传和对象存储适配能力 | 高。适合封装对象存储 Adapter 和签发上传凭证。 | 高。实现轻量直接。 | 很高。企业对象存储 SDK 与事务协调成熟。 | 高。实现快，但大型文件处理需谨慎调优。 |
| 数据库与事务支持 | 高。可接 Prisma/TypeORM/Drizzle 等，但需最终确认。 | 高。取决于 ORM 选择。 | 很高。JPA/MyBatis/事务能力成熟。 | 高。SQLAlchemy/Tortoise 等可选。 |
| 单元测试和集成测试能力 | 高。Jest/Vitest + Supertest 生态成熟。 | 高。测试轻量。 | 很高。JUnit/Testcontainers/Spring Test 成熟。 | 高。pytest + httpx 体验好。 |
| 接入百度 SSO 难度 | 中。需封装 OAuth/OIDC/CAS 或内网协议适配器。 | 中。需更多自建结构。 | 低到中。若公司已有 Java SSO SDK，接入更顺。 | 中。取决于公司是否提供 Python SDK。 |
| 后期维护成本 | 中。结构清晰，适合多人维护。 | 中到高。自由度高，规范缺失时成本上升。 | 中。企业成熟，但样板代码和框架复杂度较高。 | 中。代码简洁，但大型工程治理需要明确规范。 |
| 当前开发者学习成本 | 中。TS 熟悉者较友好，NestJS 有框架概念。 | 低。Express 最容易上手。 | 高。Java/Spring 体系较重。 | 低到中。FastAPI 上手快。 |
| 是否适合逐阶段交给 Codex 开发 | 很适合。目录和模块边界清晰，易按阶段生成。 | 适合，但需要先建立强约束工程规范。 | 适合，但样板较多，需要较多企业规范决策。 | 适合，快速原型强，但大型权限/事务需谨慎拆分。 |

## 推荐方案

### 首选：Node.js + TypeScript + NestJS

推荐原因：

1. 与当前 React + Vite 技术语境最接近，便于前后端 DTO、接口契约和环境变量约定统一。
2. NestJS 的模块化结构适合后续拆分：
   - `config`
   - `common`
   - `modules`
   - `adapters`
   - `tests`
3. 适合为百度 SSO、内部关系型数据库、对象存储、内部日志平台、网关等能力预留 Adapter。
4. 对 Codex 分阶段开发友好：可以先搭建健康检查与配置，再逐步添加模块，不容易把业务堆成单文件。
5. 不依赖 Vercel Serverless，可作为普通 Node 服务部署到公司内网、Nginx 反向代理、Docker 或 Kubernetes。

推荐但尚需确认的配套选型：

- 包管理：`pnpm` 或公司统一包管理工具。
- 测试：`Jest` 或 `Vitest`，NestJS 默认更偏 Jest。
- ORM：Prisma / TypeORM / Drizzle 需要结合公司数据库和审计要求确认。
- 数据库：MySQL / PostgreSQL / 公司内部关系型数据库需要确认。
- API 文档：OpenAPI/Swagger 是否允许内网启用需要确认。

### 备选：Java + Spring Boot

适用条件：

- 公司内网已有成熟 Java 服务治理、SSO SDK、日志 SDK、数据库访问规范。
- 运维、发布、监控、审计平台对 Spring Boot 支持最好。
- 未来需要更强事务一致性、复杂权限模型和长期多人维护。

代价：

- 与当前前端项目语言栈差异更大。
- 初始骨架和样板代码更重。
- 对当前开发者和 Codex 小步迭代成本更高。

### 不作为首选但可选：Node.js + TypeScript + Fastify/Express

优点：

- 最轻量、上手快、启动快。
- 与前端技术栈一致。

限制：

- 框架本身不强制分层，企业级规范需要自己建立。
- 后续权限、日志、异常、验证、模块化容易出现风格分裂。

适合在后端范围很小、团队希望极轻量时使用。

### 不作为首选但可选：Python + FastAPI

优点：

- API 开发效率高，OpenAPI 自动文档体验好。
- 如果未来大量 AI/搜索/文本处理服务在 Python 生态内，可减少跨语言成本。

限制：

- 企业权限、SSO、复杂事务和长期工程治理需要额外规范。
- 与当前前端 TS 类型共享较弱。

适合未来 AI 服务独立化，而不一定适合作为主业务后端首选。

## 本阶段不能直接实施的原因

仓库中未发现：

- 后端技术栈确认文档；
- 用户当前指令明确指定的技术栈；
- 已存在且正在使用的后端工程。

因此，根据阶段规则，本阶段不得创建后端工程、不得安装后端依赖、不得初始化数据库或业务模块。

## 下一阶段开始前需要用户确认

1. 后端语言与框架：是否确认采用 Node.js + TypeScript + NestJS。
2. 包管理工具：是否沿用前端 `pnpm`。
3. 测试框架：NestJS 默认 Jest，是否接受。
4. 数据库类型：MySQL、PostgreSQL 或公司内部关系型数据库。
5. ORM / 数据访问方案：Prisma、TypeORM、Drizzle 或公司内部规范。
6. 数据库迁移工具：是否由 ORM 负责，或使用公司统一迁移工具。
7. 百度 SSO 接入方式：OIDC、OAuth2、CAS、网关透传，或公司 SDK。
8. 对象存储接入方式：后端代理上传，还是前端直传 + 后端签发临时凭证。
9. 日志平台：是否有公司统一日志 SDK 或采集格式。
10. 健康检查路径：是否使用 `/health`，API 基础路径是否固定为 `/api/v1`。
