# Stage 60B 元数据关系与工作产出检索真实 API、PostgreSQL 和浏览器验收报告

## 1. Stage 60B 目标

在不部署 Ubuntu、不修改生产模拟环境的前提下，使用 Mac 本地 PostgreSQL、后端 API 和浏览器完成 Stage 60 的真实关系保存、重新读取、工作产出检索和人工验收。

## 2. 本地 PostgreSQL 状态

用户在 Mac 普通终端执行只读检查，真实结果：

- `pg_isready`：`/opt/homebrew/bin/pg_isready`，`127.0.0.1:5432 - 接受连接`。
- Homebrew：`postgresql@17 started`。
- 项目数据库连接成功；报告不记录完整 `DATABASE_URL`。
- `26 migrations found`。
- `Database schema is up to date!`。
- `migration_status_exit_code=0`。

## 3. migration status

只执行 `pnpm exec prisma migrate status --schema prisma/schema.prisma`，未执行 reset、db push、migrate dev、seed 或破坏性 migration。

## 4. 后端 E2E 真实结果

Mac 普通终端执行 PackageFile 与 Search 定向 E2E：

- Test Suites：2 passed。
- Tests：10 passed，0 failed。
- `stage60b_backend_e2e_exit_code=0`。
- 真实进入 API 测试用例，未出现 Prisma 初始化错误。
- 测试使用现有 E2E 约定的替身 repository，没有对项目 PostgreSQL 写入业务数据。

此前 Codex 沙箱执行同一 E2E 时因 `localhost:5432` 不可达失败，该历史限制保留，不覆盖 Mac 成功结果。

## 5. 本地运行状态

- backend 3000 端口监听进程工作目录为当前项目 backend。
- Vite 5173 两个监听进程工作目录均为当前项目根目录。
- `/health` HTTP 200。
- `/health/ready` HTTP 200。
- `/api/v1/auth/me` 携带 `x-dev-user: dev-system-admin` HTTP 200。
- 前端首页 HTTP 200。

## 6. PostgreSQL 和 API 库存统计

使用绝对路径 `/usr/bin/curl` 和 `/usr/bin/jq` 只读调用 API，真实结果：

| 资源 | HTTP | 返回数 | 总数 |
| --- | ---: | ---: | ---: |
| KnowledgePackage | 200 | 0 | 0 |
| FileAsset | 200 | 9 | 9 |
| BusinessScene | 200 | 3 | 3 |
| BusinessStage | 200 | 3 | 3 |
| Product | 200 | 5 | 5 |
| MaterialType | 200 | 6 | 6 |

## 7. 元数据关系 API 请求结果

首次验收未执行 `POST /api/v1/package-files`，因为当时要求选择一个已有 KnowledgePackage，而当前数据库 KnowledgePackage 总数为 0。首次没有 seed、临时创建知识包/文件资产、伪造业务记录或使用 Ubuntu 数据库替代，结论为 `BLOCKED`。

用户随后明确允许通过现有正式 API 在 Mac 本地开发数据库创建一个最小、可追踪的验收知识包。本轮真实结果：

- `POST /api/v1/knowledge-packages`：HTTP 201，curl 退出 0。
- 测试知识包：`STAGE60B-ACCEPTANCE-20260728T073241Z`。
- `knowledgePackageId=436792ff-ab5d-4ec8-8f90-d14dbf387174`。
- 使用已有 BusinessScene、BusinessStage、Product 和 MaterialType；没有创建其他字典、用户、角色或权限数据。
- 从正式 FileAsset API 按 UI 的 `ACTIVE + isEnabled=true` 规则选中已有文件资产 `4ef64a8c-e132-4cec-9dfd-99fffcd75dcc`，显示名称为 `截屏2026-07-20 14.20.43.png`。
- `POST /api/v1/package-files`：HTTP 201，curl 退出 0。
- `packageFileId=d652bfa8-7301-4a59-bcd0-3818903db083`。
- 创建响应中的 KnowledgePackage ID 和 FileAsset ID 与选定对象一致。
- `GET /api/v1/package-files/:id`：HTTP 200，身份字段复核通过。
- 按 KnowledgePackage 查询关系列表：HTTP 200，关系存在且身份字段一致。
- 重复提交相同关系：HTTP 409，错误码 `CONFLICT`。
- 先确认一个随机、格式合法的 FileAsset UUID 不存在，再提交关系：HTTP 404，错误码 `NOT_FOUND`。
- 未执行 seed、直接 SQL、schema/migration 修改、FileAsset 上传或 Ubuntu 数据库访问。

## 8. Internal server error 是否复现

本轮已经执行真实关系写入、重复关系和不存在 FileAsset 三条路径，均未复现 Internal server error。真实结果分别为 201、409 和 404；已知 Prisma P2002/P2003 映射获得真实 API 行为验证。

## 9. 所有工作产出词条测试结果

Search E2E 的 10 个测试全部通过，覆盖默认检索、维度组合、空结果、分页、排序和非法 UUID 契约。首次检查时 KnowledgePackage 为空；本轮测试知识包创建后，尚未逐个完成全部合法工作产出词条的真实 API 和页面状态验收。

## 10. 浏览器人工验收清单

首次验收因没有现有 KnowledgePackage 而未执行浏览器人工验收。本轮补充检查确认实际交互与原清单文案不同：

- “新增元数据关系”是资料维护页面中的固定表单，不是独立弹窗。
- PackageFile 的真实创建入口是“添加已有文件”弹窗：选择 FileAsset 后点击“添加到知识包”。
- “保存知识包”只保存知识包整体，不能作为 PackageFile 关系创建按钮。
- 页面不存在独立的“关系保存”按钮，因此不再以该按钮作为验收条件。

按真实交互修正后的验收状态：

- [x] 测试知识包的包内文件列表显示目标文件 `截屏2026-07-20 14.20.43.png`。
- [x] “添加已有文件”弹窗将该目标文件标记为“已关联”。
- [x] 弹窗能够列出其他有效 FileAsset。
- [ ] 未选择 FileAsset 时，弹窗底部“添加到知识包”按钮不可用。
- [ ] 页面明确显示所属知识包。
- [ ] 浏览器刷新后关系仍存在。
- [ ] 列表能够明确看出关系对应的目标文件。
- [ ] 浏览器 Network 中相关请求没有 500。
- [ ] 浏览器控制台无相关运行时错误。
- [ ] 发生校验错误时已填写内容不会被清空。
- [ ] 实际创建新关系时，“添加到知识包”按钮显示进行中状态并锁定。
- [x] 本轮没有新增第二条关系。
- [x] 本轮没有删除关系、知识包、FileAsset，也没有重置数据。

“添加到知识包”进行中状态只有实际创建新关系时才能观察。本轮遵守禁止创建额外关系的要求，因此该项未执行；这不是失败，也不把未观察结果记为通过。

工作产出检索仍待完成：

- [ ] 所有合法工作产出词条、清空筛选、关键词组合和其他维度组合
- [ ] 无结果显示“暂无结果”而不是“检索失败”
- [ ] 切换筛选后回到第一页

## 11. 发现并修复的补充问题

本阶段尚未发现新的业务代码问题。首次环境阻塞是“数据库 schema 已存在但没有 KnowledgePackage 基线”；用户随后调整规则，允许通过正式 API 创建一个带唯一前缀的最小验收知识包，该阻塞已经解除。一次库存脚本因 shell 中命令解析问题返回 127，随后改用 `/usr/bin/curl`、`/usr/bin/jq` 和 `/usr/bin/mktemp` 重试成功。

## 12. 实际执行命令和真实结果

- `pg_isready -h 127.0.0.1 -p 5432`：退出 0。
- `brew services list`：`postgresql@17 started`，退出 0。
- `pnpm exec prisma migrate status --schema prisma/schema.prisma`：退出 0，26 migrations up to date。
- `pnpm test:e2e --runInBand package-file.e2e-spec.ts search.e2e-spec.ts`：退出 0，2 suites/10 tests passed。
- `/health`、`/health/ready`、`/auth/me` 和 Vite 首页：HTTP 200。
- 库存 API：全部 HTTP 200；KnowledgePackage 总数 0。
- 正式 API 创建最小测试知识包：HTTP 201，curl 退出 0。
- 正式 FileAsset API 筛选可用目标：HTTP 200，共 9 个可选项。
- 正式 API 创建 PackageFile：HTTP 201，详情和列表 GET 均为 HTTP 200。
- 重复关系检查：HTTP 409，`CONFLICT`。
- 不存在 FileAsset 检查：HTTP 404，`NOT_FOUND`。

## 13. 未执行事项

尚未完成浏览器刷新持久化确认、按钮禁用状态、Network/Console 检查、全部 6 个工作产出词条逐项验收及最终测试数据清理决策。未执行 seed、直接 SQL、Ubuntu/生产模拟环境访问、release、rollback、Docker、Git commit 或 push。未修改真实 env、schema、migration、systemd 或 Nginx。

## 14. 已知风险

1. API 写入和重新读取已通过，但浏览器刷新后的持久化显示仍待人工确认。
2. “添加到知识包”的进行中状态因禁止新增第二条关系而未执行，不能宣称通过。
3. 浏览器工作产出逐词条、空状态、分页重置和组合筛选仍待完成。

## 15. 结论

**BLOCKED（首次结论，历史记录）**

首次阻塞原因是项目本地数据库虽然可连接且 migration up to date，但 KnowledgePackage 总数为 0；当时规则要求选择已有知识包，且禁止创建测试基线，因此真实关系 API 和浏览器验收无法执行。

**当前复验状态：IN PROGRESS**

规则调整后，最小测试知识包、真实 PackageFile 创建、GET 重读、重复关系 409、不存在 FileAsset 404 均已通过，且未复现 Internal server error。Stage 60B 尚未形成新的最终结论；必须等待浏览器刷新持久化确认、全部 6 个工作产出词条和剩余人工清单完成后，再按结论规则判定。
