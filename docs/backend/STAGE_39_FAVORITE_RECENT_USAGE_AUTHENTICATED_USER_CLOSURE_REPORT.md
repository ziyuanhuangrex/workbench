# Stage 39 Favorite / RecentUsage 登录用户闭环报告

## 1. 目标与开发前状态

Stage 39 目标是让 Favorite 与 RecentUsage 的正式 HTTP 链路只使用 `request.currentUser.id`，建立到 `users.id` 的数据库关系，并让前端 API 模式使用真实接口，同时保留 localStorage 行为。开发前两个模块虽已认证，但 service/repository、公开查询 DTO 和数据库仍以 `userKey` 为核心；前端只有本地最近使用，无真实 Favorite API 闭环。

开发前检查了三份 Stage 39A 报告、git 状态、Prisma schema、认证/权限守卫、Favorite 与 RecentUsage controller-service-repository-DTO-test 全链路、前端 repository/service、知识包详情成功入口。现有 `schema.prisma` 中未提交的 `userId`/relation 改动与报告方向一致，因此予以保留并在其上增量完成。

## 2. 数据库模型与 migration

`Favorite`、`RecentUsage` 新增 nullable UUID `userId` 和到 `User.id` 的 Restrict relation；`User` 增加反向 relations。`userKey`、旧索引、旧唯一约束、软删除、version、时间字段均保留。新增 migration：`20260721090000_add_authenticated_user_identity_to_favorite_recent_usage`。

迁移先新增 nullable 列，再仅将 `userKey = users.id::text` 的记录回填，无法映射的旧记录保持 `userId IS NULL`，不删除、不猜测归属；新增外键、用户查询索引，以及仅对非空 userId 生效的 active partial unique index，保证每个用户/知识包最多一条有效记录。新业务写入同时写兼容 `userKey=userId` 与正式 user relation。未修改历史 migration 或 seed。

## 3. 后端闭环与 API 契约

Favorite/RecentUsage controller 的列表、状态、创建、记录、清除、单条读取和单条删除均从 `CurrentUser.id` 传入。Repository 正式按 `userId` 查询，单条读取/删除也附带 userId，避免跨用户读取或修改。公开 DTO 已移除 `userKey`；不存在 `userId`/`ownerId` 输入，Global ValidationPipe 会拒绝额外字段。响应 select 不再返回 `userKey` 或 `userId`。

Favorite 保留重复收藏幂等、软删除恢复、optimistic lock 和唯一冲突收敛；RecentUsage 保留 touch、useCount、lastUsedAt、恢复、清理上限、倒序默认排序和唯一冲突收敛。写入前继续检查未删除知识包。权限沿用现有模块级 PermissionGuard；项目目前没有知识包行级 ACL，本阶段没有虚构一套行级规则。日志仅记录 userId hash，异常继续由统一异常过滤器处理。

## 4. 前端实现

新增 Favorite/RecentUsage API 与 local repository、对应 service。API repository 使用统一 request client，自动携带现有认证头，不发送 userKey/userId；API 失败直接抛错，不回退 localStorage。local 模式保留旧最近使用迁移，并增加独立本地收藏 key。

知识包卡片新增最小化收藏/取消按钮和 pending 防重复点击；状态来自当前用户 Favorite 列表，用户 ID 改变时重新加载。最近使用改为详情请求成功后再记录，详情失败不记录；记录失败不会阻止已成功详情展示，也不会伪造本地成功。最近使用面板增加空状态。收藏列表以当前搜索结果卡片上的收藏状态呈现，未新增大范围页面结构。

## 5. 安全与模式差异

- API：真实服务器数据、认证用户隔离、失败不回退。
- localStorage：本机数据，不宣称服务器同步，旧 recent usage key 继续兼容。
- mock：未扩大 mock 行为。
- 响应不包含 passwordHash、storageKey、服务器路径或 Prisma 原始错误。

## 6. 测试与验证真实结果

- `pnpm prisma format`：通过。
- `pnpm db:generate`：通过。
- `pnpm build`（backend）：通过。
- `pnpm typecheck`：通过。
- `pnpm lint`：通过。
- `pnpm test`（backend）：41 suites / 369 tests 全部通过。
- 前端 `pnpm test`：本次补充 Favorite/RecentUsage API 路由、HTTP 方法、禁止身份参数及 API 失败不回退行为测试后，91/91 通过。
- 前端 `pnpm run build`：通过。
- 用户在本次修复前提供的最新定向 E2E 基线为：2 suites 中 1 passed / 1 failed，11 tests 中 10 passed / 1 failed；唯一业务失败是 Favorite status 正常请求仍携带已禁止的 `userKey`，后端按 Global ValidationPipe 正确返回 400。
- 本次已将两处正常 Favorite status 请求改为仅传 `knowledgePackageId`，身份继续由 `authenticatedRequest` 对应的 `currentUser.id` 决定；未修改生产接口或 ValidationPipe。
- 本次同时新增安全断言：Favorite/RecentUsage 主动提交 `userKey` 或 `userId` 均应返回 400；两个 E2E 文件中不再有把身份字段作为正常公开请求参数的调用。
- 本地补充验证中，新 migration 已成功应用。
- `pnpm prisma migrate status`：通过，数据库 schema 已同步。
- Favorite/RecentUsage 定向 E2E：2/2 suites 通过，13/13 tests 通过。
- `pnpm test:e2e`：完整后端 E2E 全部通过。
- 数据库迁移、身份契约安全断言以及完整后端回归均已取得通过结果，先前的数据库连接阻塞已解除。
- 曾误用 `pnpm test -- --runInBand`，Jest 将参数识别为测试 pattern 并报告 no tests；随后使用正确命令，全量 unit tests 通过。

## 7. 文件状态

新增：Stage 39 migration、Favorite/RecentUsage API/local repositories、Favorite/RecentUsage services、本报告。修改：Prisma schema、两个模块 controller/service/repository/DTO 与相关 unit fixture、前端 main/WorkbenchPage/ResultPanel/RecentUsagePanel/storage key。删除未使用且公开接受 userKey 的 clear DTO。Seed 未改。

## 8. 人工验收步骤

1. 启动 PostgreSQL，进入 `backend` 执行 `pnpm db:migrate:deploy`，再执行 `pnpm prisma migrate status`。
2. 查询 schema 确认两表 userId、UUID 类型、外键、查询索引和 active partial unique indexes；记录迁移前后两表数量，确认未减少。
3. `pnpm start:dev` 启动后端；项目根目录以 `VITE_DATA_SOURCE=api pnpm dev` 启动前端。
4. 登录用户 A，收藏知识包，刷新确认仍存在；取消后刷新确认消失。
5. 成功展开一个知识包详情，返回查看最近使用；再次打开确认没有重复条目且 useCount 更新。
6. 打开另一个知识包，确认它按 lastUsedAt 排在最前。
7. 切换用户 B，确认看不到 A 的收藏和最近使用；创建 B 自己的数据。
8. 切回 A，确认 A 数据仍在。
9. 切换 `VITE_DATA_SOURCE=local`，确认最近使用与收藏在本地模式工作，且不会请求服务器或宣称同步。
10. 浏览器验收完成后记录实际结果；数据库迁移、定向 E2E、完整 E2E 和 migrate status 已通过，无需作为待补阻塞项。

上述浏览器验收尚未由用户执行，不能标记为已通过；该项记录为非阻塞人工验收事项。

## 9. 已知限制与结论

当前权限模型只有模块级 Permission，没有知识包行级 ACL，这是已知限制，不影响 Stage 39 既定验收范围。新 migration 已应用，Prisma schema 已同步，Favorite/RecentUsage 定向 E2E 13/13 通过，完整后端 E2E 全部通过，前端行为测试 91/91 通过。浏览器人工验收尚未执行，作为非阻塞项继续保留。

**Stage 39验收通过，可以进入Stage 40。**
