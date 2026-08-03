# Stage 27 Development Authentication E2E Report

## 1. 本阶段目标

阶段 27 目标是在本地 PostgreSQL 开发环境中完成开发认证端到端联调：

- Migration。
- Seed。
- Seed 幂等。
- 后端启动。
- `/auth/me`。
- 开发用户 200 / 401 / 403 行为。
- 前端 API 模式与开发身份切换器。
- production 安全保护。

本阶段不扩展认证架构，不实现真实百度 SSO、JWT、Session、登录页、按钮级权限、Favorite / RecentUsage userKey 迁移或业务 Repository 全量切换。

## 2. 本地 PostgreSQL 状态

当前执行环境未检测到可用的本地 PostgreSQL 命令行工具输出：

- `psql`：未检测到。
- `pg_isready`：未检测到有效输出。

当前仓库中不存在 `backend/.env`。

因此本阶段真实数据库联调被本地数据库环境阻塞。

## 3. DATABASE_URL 是否配置

未配置。

检查结果：

```text
backend_env_exists=no
```

未输出任何真实连接字符串。

## 4. 是否使用生产数据库

否。

本阶段没有连接任何数据库，更没有连接生产数据库。

## 5. Migration 执行结果

命令：

```bash
cd backend
pnpm db:migrate:deploy
```

结果：

```text
失败。
```

失败原因：

```text
Environment variable not found: DATABASE_URL.
```

未执行任何 Migration，未修改历史 Migration。

## 6. 执行的 Migration 数量

仓库中已有 17 个 Migration 目录：

- `20260715000000_add_business_scene`
- `20260715010000_add_product`
- `20260715020000_add_product_category`
- `20260715030000_add_business_stage`
- `20260715040000_add_material_type`
- `20260715050000_add_knowledge_package`
- `20260715060000_add_file_asset`
- `20260715070000_add_file_version`
- `20260715080000_add_package_file`
- `20260715090000_add_favorite`
- `20260715100000_add_recent_usage`
- `20260715110000_add_department`
- `20260715120000_add_role`
- `20260716130000_add_permission`
- `20260716140000_add_role_permission`
- `20260716150000_add_user`
- `20260716160000_add_user_role`

由于缺少 `DATABASE_URL`，实际执行数量为 0。

## 7. Seed 第一次结果

命令：

```bash
cd backend
pnpm db:seed
```

结果：

```text
失败。
```

失败原因：

```text
Environment variable not found: DATABASE_URL.
```

## 8. Seed 第二次结果

命令：

```bash
cd backend
pnpm db:seed
```

结果：

```text
失败。
```

失败原因同第一次：

```text
Environment variable not found: DATABASE_URL.
```

## 9. Seed 是否幂等

未验证。

原因：本机未配置 `DATABASE_URL`，Seed 未能连接数据库。

## 10. 开发用户数据

从 Seed 定义静态检查到 6 个开发用户：

- `dev-system-admin`：ACTIVE，绑定 `system-admin`。
- `dev-knowledge-admin`：ACTIVE，绑定 `knowledge-admin`。
- `dev-knowledge-user`：ACTIVE，绑定 `knowledge-user`。
- `dev-no-permission`：ACTIVE，不绑定角色。
- `dev-disabled-user`：DISABLED，不绑定角色。
- `dev-locked-user`：LOCKED，不绑定角色。

由于 Seed 未执行，数据库中实际数据未验证。

## 11. Role 数据

从 Seed 定义静态检查到 3 个系统角色：

- `system-admin`
- `knowledge-admin`
- `knowledge-user`

由于 Seed 未执行，数据库中实际数据未验证。

## 12. Permission 数据

Stage 25 报告和权限目录定义显示当前权限总数为 63。

由于 Seed 未执行，数据库中实际数据未验证。

## 13. UserRole 数据

Seed 定义包含：

- `dev-system-admin` -> `system-admin`
- `dev-knowledge-admin` -> `knowledge-admin`
- `dev-knowledge-user` -> `knowledge-user`

由于 Seed 未执行，数据库中实际数据未验证。

## 14. RolePermission 数据

Seed 定义包含：

- `system-admin`：全部 63 个权限。
- `knowledge-admin`：业务配置、知识资产、搜索、收藏、最近使用权限。
- `knowledge-user`：业务配置和知识资产只读、搜索、收藏、最近使用权限。

由于 Seed 未执行，数据库中实际数据未验证。

## 15. 后端启动结果

未启动。

原因：

- 真实认证联调依赖已完成 Migration 和 Seed 的数据库。
- 当前缺少 `DATABASE_URL`，不能完成数据库准备。
- 当前 Codex 执行环境的 e2e 仍存在 `listen EPERM` 端口监听限制。

## 16. health 结果

未实际请求。

阻塞原因：未启动后端服务。

## 17. system ping 结果

未实际请求。

阻塞原因：未启动后端服务。

## 18. 缺少身份结果

未实际请求。

预期：`GET /api/v1/auth/me` 缺少 `x-dev-user` 返回 401。

## 19. 各开发用户 /auth/me 结果

未实际请求。

待数据库环境具备后验证：

- `dev-system-admin`：预期 200。
- `dev-knowledge-admin`：预期 200。
- `dev-knowledge-user`：预期 200。
- `dev-no-permission`：预期 200。
- `dev-disabled-user`：预期 403。
- `dev-locked-user`：预期 403。
- `unknown-user`：预期 401。

## 20. 停用用户结果

未实际请求。

预期：`dev-disabled-user` 返回 403。

## 21. 锁定用户结果

未实际请求。

预期：`dev-locked-user` 返回 403。

## 22. 未知用户结果

未实际请求。

预期：`unknown-user` 返回 401，不自动创建用户，不回退管理员。

## 23. 权限保护矩阵

基于 Stage 25 报告和 Seed 定义，预期矩阵：

- `dev-system-admin`：允许访问系统管理接口。
- `dev-knowledge-admin`：允许访问知识维护接口，不允许权限管理接口。
- `dev-knowledge-user`：允许普通查看和搜索，不允许管理类写操作。
- `dev-no-permission`：受保护业务接口返回 403。
- 缺少身份：受保护接口返回 401。

由于数据库 Seed 未执行，真实矩阵未验证。

## 24. 前端 API 模式结果

未启动前端 API 模式进行浏览器联调。

原因：后端真实数据库联调未准备完成。

前端 API 模式代码已在 Stage 26 完成，且本阶段重新验证前端测试和构建通过。

## 25. 身份切换器结果

未进行浏览器实际切换验证。

Stage 26 单元测试已覆盖：

- 白名单用户。
- URL > localStorage > env 优先级。
- production 不产生开发 Header。
- 非白名单拒绝。

真实浏览器联调待本地数据库和后端服务具备后复验。

## 26. 401 显示

未进行真实浏览器联调。

Stage 26 前端状态映射测试已覆盖 401 -> `unauthorized`。

## 27. 403 显示

未进行真实浏览器联调。

Stage 26 前端状态映射测试已覆盖 403 -> `forbidden`。

## 28. CORS 结果

未进行浏览器 OPTIONS 预检实际请求。

静态检查显示后端 CORS 已允许：

- `Content-Type`
- `Accept`
- `x-dev-user`
- `x-request-id`

## 29. production 安全结果

已重新执行前端 production build。

结果：

- 构建通过。
- 前端单元测试覆盖 production 不发送 `x-dev-user`。
- 前端单元测试覆盖 production 不启用 development identity。
- 构建产物中未发现数据库密码、AccessKey、SecretKey、SSO Secret 等敏感配置。

后端 production + `AUTH_PROVIDER=development` 启动失败未实际验证，原因是本阶段未启动后端服务。

## 30. 前端测试

命令：

```bash
pnpm test
```

结果：

```text
通过。23 个测试全部通过。
```

## 31. 前端构建

命令：

```bash
pnpm run build
```

结果：

```text
通过。Vite production build 成功。
```

## 32. 后端 db:generate

命令：

```bash
cd backend
pnpm db:generate
```

结果：

```text
通过。Prisma Client v6.19.3 已生成。
```

## 33. 后端 build

命令：

```bash
cd backend
pnpm build
```

结果：

```text
通过。
```

## 34. 后端 typecheck

命令：

```bash
cd backend
pnpm typecheck
```

结果：

```text
通过。
```

## 35. 后端 lint

命令：

```bash
cd backend
pnpm lint
```

结果：

```text
通过。
```

## 36. 后端 unit test

命令：

```bash
cd backend
pnpm test
```

结果：

```text
通过。34 个测试套件、305 个测试全部通过。
```

## 37. 后端 e2e

命令：

```bash
cd backend
pnpm test:e2e
```

结果：

```text
未通过。
```

失败原因：

```text
listen EPERM: operation not permitted 0.0.0.0
```

该错误为当前 Codex 沙箱端口监听限制，与 Stage 26 记录一致。

## 38. 创建文件

- `docs/development/LOCAL_POSTGRES_AUTH_SETUP_GUIDE.md`
- `docs/reports/stages/stage-20-39/STAGE_27_DEVELOPMENT_AUTH_E2E_REPORT.md`

## 39. 修改文件

无业务代码修改。

## 40. 是否修改 Prisma Model

否。

## 41. 是否修改旧 Migration

否。

## 42. 是否修改 Seed

否。

## 43. 是否修改认证结构

否。

## 44. 是否修改权限结构

否。

## 45. 是否修改业务页面

否。

## 46. 是否修改 Favorite / RecentUsage

否。

## 47. 是否加入真实密钥

否。

## 48. 当前阻塞项

当前 Stage 27 被本地数据库环境阻塞：

- 未配置 `backend/.env`。
- 未配置 `DATABASE_URL`。
- 未检测到可用 PostgreSQL 命令行工具输出。
- Migration 和 Seed 均无法连接数据库。
- 后端真实启动、curl、前端 API 模式浏览器联调均需数据库准备完成后复验。

当前 e2e 仍被 Codex 沙箱端口监听限制阻塞：

```text
listen EPERM: operation not permitted 0.0.0.0
```

## 49. Stage 27 是否通过

```text
Stage 27 被本地数据库环境阻塞。
```

不能写验收通过。

待满足以下条件后复验：

1. 本机安装并启动 PostgreSQL。
2. 创建本项目专用开发数据库。
3. 在 `backend/.env` 配置本地 `DATABASE_URL`。
4. 执行 `pnpm db:migrate:deploy`。
5. 连续执行两次 `pnpm db:seed`。
6. 启动后端并完成 `/auth/me` 和权限矩阵 curl 验证。
7. 启动前端 API 模式并完成浏览器身份切换验证。

## 50. Stage 27 Seed userType 修正结果

### PostgreSQL 状态

用户已确认：

- PostgreSQL 已连接。
- `DATABASE_URL` 已生效。
- 数据库 `workbench_dev` 可访问。
- 17 个 Migration 已全部应用。
- `pnpm prisma migrate status` 显示 `Database schema is up to date`。

当前 Codex 沙箱复验情况：

- `backend/.env` 已存在。
- `DATABASE_URL` 已存在，报告未输出真实值。
- `lsof -i :5432` 显示本机 PostgreSQL 正在监听 `localhost:5432`。
- Node TCP 连接 `localhost:5432` 返回 `EPERM`。
- `pnpm prisma migrate status` 能读取到数据库名 `workbench_dev`，但 schema engine 无法在当前沙箱中继续访问数据库。

因此，本次代码修正已完成，但当前 Codex 沙箱仍无法完成真实数据库写入复验。

### 原错误

`pnpm db:seed` 原失败原因为：

```text
users 表违反 users_userType_check 约束。
```

错误数据语义：

```text
User.userType = DEVELOPMENT
```

而 Stage 21 User Model 与数据库 CHECK 约束只允许：

- `INTERNAL`
- `EXTERNAL`
- `SERVICE`

### 修正内容

已将开发测试用户的 `User.userType` 统一修正为：

```text
INTERNAL
```

保留认证来源语义：

```text
authenticationSource = DEVELOPMENT
```

未把认证来源改成 `INTERNAL`。

### 修改文件

- `backend/prisma/seed.ts`
- `backend/src/modules/authorization/role-permission-matrix.ts`
- `backend/src/modules/authorization/role-permission-matrix.spec.ts`

### 具体修改

`DEVELOPMENT_USER_SEEDS` 新增 `userType: 'INTERNAL'`。

`seed.ts` 中开发用户 upsert 改为使用：

```ts
userType: user.userType
```

不再写入：

```ts
userType: 'DEVELOPMENT'
```

新增测试覆盖：

- 所有开发测试用户的 `userType` 均属于 `INTERNAL / EXTERNAL / SERVICE`。
- 六个开发测试用户均使用 `INTERNAL`。
- 不再将 `DEVELOPMENT` 写入 `User.userType`。
- 开发用户状态保持正确。
- 开发用户角色映射保持正确。

### 是否修改 User Model

否。

### 是否修改历史 Migration

否。

### 是否修改数据库 CHECK 约束

否。

### 是否新增 DEVELOPMENT 用户类型

否。

### 是否修改认证架构

否。

### 是否修改权限架构

否。

### 运行结果

命令：

```bash
cd backend
pnpm db:generate
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

结果：

- `pnpm db:generate`：通过。
- `pnpm build`：通过。
- `pnpm typecheck`：通过。
- `pnpm lint`：通过。
- `pnpm test`：通过，34 个测试套件、306 个测试全部通过。

### Seed 第一次结果

命令：

```bash
pnpm db:seed
```

当前 Codex 沙箱结果：

```text
失败。
PrismaClientInitializationError: Can't reach database server at `localhost:5432`
```

错误码：

```text
P1001
```

该错误发生在当前沙箱访问本机 PostgreSQL 端口阶段，不是 `users_userType_check` 约束错误。

### Seed 第二次结果

命令：

```bash
pnpm db:seed
```

当前 Codex 沙箱结果：

```text
失败。
PrismaClientInitializationError: Can't reach database server at `localhost:5432`
```

错误码：

```text
P1001
```

### Seed 是否幂等

当前 Codex 沙箱未能完成数据库写入，因此未验证。

代码层面仍保留原有 upsert / 恢复策略，未引入 truncate、reset、deleteMany 或物理删除逻辑。

### 是否产生重复数据

当前 Codex 沙箱未完成 Seed 写入，无法从数据库验证。

本次修正未改变 Role、Permission、UserRole、RolePermission 的幂等策略。

### Stage 27 是否可以继续认证联调

代码层面的 `userType` 阻塞已修正。

在能够从执行环境连接到 `localhost:5432` 的终端中，可以继续执行：

```bash
cd backend
pnpm db:seed
pnpm db:seed
pnpm start:dev
```

随后继续 `/auth/me` 与前端 API 模式联调。

当前 Codex 沙箱内仍被本地 PostgreSQL 端口访问限制阻塞，不能写完整验收通过。
