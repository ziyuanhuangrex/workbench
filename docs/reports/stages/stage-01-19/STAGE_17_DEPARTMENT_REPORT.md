# Stage 17 Department Module Report

## 1. 本阶段目标

本阶段开发 Department 基础模块，提供企业组织架构部门节点的 CRUD、树查询、移动、软删除、乐观锁和层级循环校验。

## 2. Department Model

新增 Prisma Model：`Department`。

字段包括：

- `id`
- `code`
- `name`
- `description`
- `parentId`
- `path`
- `level`
- `sortOrder`
- `isEnabled`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `version`

## 3. 自关联

Department 通过 `parentId` 建立自关联：

- `parent Department?`
- `children Department[]`

外键采用 `onDelete: Restrict`。

## 4. 字段和约束

- `code` 全局唯一。
- `code` 最大 64。
- `name` 最大 128。
- `description` 最大 1000。
- `path` 最大 2000。
- `sortOrder` 范围 0 到 1,000,000。
- `level` 范围 1 到 10。

## 5. path 规则

`path` 由后端生成：

- 根部门：`/{id}`
- 子部门：`/{parentPath}/{id}`

客户端不能传入 `path`。

## 6. level 规则

- 根部门 `level = 1`。
- 子部门 `level = parent.level + 1`。
- 移动后重新计算自身和有效后代的 `level`。

## 7. 最大深度

最大深度集中定义为 `DEPARTMENT_MAX_DEPTH = 10`。

## 8. Migration

新增独立 migration：

- `backend/prisma/migrations/20260715110000_add_department/migration.sql`

该 migration 只创建 `departments` 表、自关联外键、约束和索引。

## 9. DTO

新增 DTO：

- `CreateDepartmentDto`
- `UpdateDepartmentDto`
- `MoveDepartmentDto`
- `DeleteDepartmentQueryDto`
- `ListDepartmentsQueryDto`
- `DepartmentTreeQueryDto`
- `DepartmentParamDto`

## 10. API

新增 API：

- `GET /api/v1/departments`
- `GET /api/v1/departments/tree`
- `GET /api/v1/departments/:id`
- `POST /api/v1/departments`
- `PUT /api/v1/departments/:id`
- `PATCH /api/v1/departments/:id/move`
- `DELETE /api/v1/departments/:id?version=<number>`

`/tree` 已放在 `/:id` 之前注册。

## 11. 创建规则

创建时：

- trim `code` 和 `name`。
- 校验 code 未被使用。
- 校验父部门存在。
- Service 使用 `crypto.randomUUID()` 预生成 id。
- 根据 parent 自动生成 path 和 level。

## 12. 更新规则

普通更新只允许：

- `name`
- `description`
- `sortOrder`
- `isEnabled`
- `version`

不允许更新：

- `code`
- `parentId`
- `path`
- `level`

## 13. 移动规则

移动必须使用 `PATCH /departments/:id/move`。

支持：

- `parentId = null` 移动为根部门；
- 移动到其它父部门；
- 同步更新自身和全部未软删除后代。

## 14. 循环校验

以下场景拒绝：

- 移动到自己；
- 移动到直接子部门；
- 移动到任意后代；
- 移动后超过最大层级。

## 15. 后代更新

移动时查询当前部门所有未软删除后代，并在同一事务中更新后代 `path` 和 `level`。

## 16. 删除保护

存在未软删除子部门时，禁止删除当前部门，返回 `CONFLICT`。

## 17. 树查询

树查询通过一次候选查询获取部门数据，并在 Service 内按 `parentId` 组装树，避免 N+1。

支持：

- `rootId`
- `isEnabled`
- `maxDepth`

## 18. 分页与筛选

列表支持：

- `page`
- `pageSize`
- `keyword`
- `parentId`
- `level`
- `isEnabled`
- `sortBy`
- `sortOrder`

keyword 搜索 `code`、`name`、`description`。

## 19. 软删除

删除只设置 `deletedAt`，不物理删除，不级联删除。

## 20. 乐观锁

更新、移动、删除使用 `version`。成功后 `version + 1`。

## 21. Repository

新增 `DepartmentRepository`，只负责 Prisma 数据访问。

## 22. Service

新增 `DepartmentService`，负责业务规则、事务、树组装、异常映射和 Logger。

## 23. Controller

新增 `DepartmentController`，负责 Department API 路由。

## 24. 异常映射

- 不存在：`NOT_FOUND`
- code 重复：`CONFLICT`
- 存在有效子部门：`CONFLICT`
- 移动循环：`BAD_REQUEST`
- 超过最大层级：`BAD_REQUEST`
- 乐观锁失败：`VERSION_CONFLICT`
- DTO 校验失败：`VALIDATION_ERROR`

## 25. Logger

复用 `BackendLoggerService`。

记录：

- 创建成功；
- 更新成功；
- 移动成功；
- 软删除成功。

日志不记录请求体、Token、Cookie、Authorization、密钥或数据库连接信息。

## 26. 创建文件

- `backend/prisma/migrations/20260715110000_add_department/migration.sql`
- `backend/src/modules/department/dto/create-department.dto.ts`
- `backend/src/modules/department/dto/update-department.dto.ts`
- `backend/src/modules/department/dto/move-department.dto.ts`
- `backend/src/modules/department/dto/delete-department-query.dto.ts`
- `backend/src/modules/department/dto/list-departments-query.dto.ts`
- `backend/src/modules/department/dto/department-tree-query.dto.ts`
- `backend/src/modules/department/dto/department-param.dto.ts`
- `backend/src/modules/department/department.controller.ts`
- `backend/src/modules/department/department.service.ts`
- `backend/src/modules/department/department.repository.ts`
- `backend/src/modules/department/department.module.ts`
- `backend/src/modules/department/department.service.spec.ts`
- `backend/test/department.e2e-spec.ts`
- `docs/backend/DEPARTMENT_MODULE_SPEC.md`
- `docs/reports/stages/stage-01-19/STAGE_17_DEPARTMENT_REPORT.md`

## 27. 修改文件

- `backend/prisma/schema.prisma`
- `backend/src/app.module.ts`

## 28. 新增依赖

无。

## 29. db:generate 结果

通过。

执行结果：

- Prisma schema 加载成功；
- Prisma Client v6.19.3 生成成功。

## 30. build 结果

通过。

执行命令：

- `pnpm build`

## 31. typecheck 结果

通过。

执行命令：

- `pnpm typecheck`

## 32. lint 结果

通过。

执行命令：

- `pnpm lint`

## 33. unit test 结果

通过。

执行命令：

- `pnpm test`

结果：

- Test Suites: 21 passed, 21 total
- Tests: 175 passed, 175 total

## 34. e2e 结果

未通过，原因是当前 Codex 沙箱环境限制监听端口。

执行命令：

- `pnpm test:e2e`

实际现象：

- Nest 应用初始化成功；
- Department 路由已完成映射；
- 出现 `listen EPERM: operation not permitted 0.0.0.0`；
- supertest 随后出现 `Cannot read properties of null (reading 'port')`。

该问题与前序阶段一致，属于沙箱网络监听限制。本阶段已保留 e2e 测试文件，未跳过、未删除、未改变监听方式规避。

## 35. 前端构建结果

通过。

执行命令：

- 项目根目录 `pnpm run build`

结果：

- Vite production build 成功；
- 未修改前端代码。

## 36. Migration 是否真实执行

否。本阶段只创建 migration 文件，没有连接真实 PostgreSQL 执行 migration。

## 37. 是否连接真实数据库

否。

## 38. 是否新增 User

否。

## 39. 是否新增 Role 或 Permission

否。

## 40. 是否实现认证

否。

## 41. 是否修改其它业务模块

否。仅在 `AppModule` 注册 DepartmentModule。

## 42. 是否修改前端

否。

## 43. 是否存在真实密钥

否。

## 44. 当前阻塞项

当前仅存在 Codex 沙箱 e2e 端口监听限制。后端 build、typecheck、lint、unit test 和前端构建均已通过。

## 45. 下一阶段建议

后续如进入组织与用户体系，应单独设计 User、UserDepartment、Role、Permission 和百度 SSO 适配，不应在 Department 模块中混入认证或权限逻辑。

## 46. Stage 17 验收结论

Stage 17 Department Module 验收通过。

满足项：

- Department Model 已创建；
- parentId 自关联已建立；
- code 全局唯一且普通更新不可修改；
- path 由后端生成；
- level 由后端计算；
- 最大层级 10；
- 创建子部门验证父部门；
- 移动部门使用事务；
- 禁止移动到自身或后代；
- 移动后更新全部有效后代；
- 存在有效子部门时禁止删除；
- 树查询避免 N+1；
- 软删除已完成；
- 乐观锁已完成；
- 未新增 User；
- 未新增 Role 或 Permission；
- 未实现认证；
- 未修改其它业务模块行为；
- 未修改前端；
- db:generate、build、typecheck、lint、unit test 和前端构建通过。

说明：

- e2e 测试文件已创建并保留；
- e2e 当前未通过的唯一阻塞为 Codex 沙箱 `listen EPERM` 限制。
