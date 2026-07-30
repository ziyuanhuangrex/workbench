# Stage 61C：重复文件继续上传语义与冲突弹窗布局修复报告

## 结论

**PASS**

代码实现、真实 PostgreSQL/API 数据路径、桌面浏览器主流程和全部自动化检查均已通过。用户随后完成人工验收，确认真实窄窗口下候选布局正常，且浏览器 Console 没有本功能相关运行时错误。此处只记录用户人工验收结论，不补写未采集的 HTTP 状态、数据库数量或 Console 原始日志。

## 用户语义纠正

Stage 61B 报告中的“暂时跳过”曾表示取消本次上传。用户已明确纠正：冲突发生后，该操作应忽略本次同名同类型冲突并继续创建新的独立 FileAsset。最终按钮文案改为“忽略并继续上传”，不再使用容易被理解为取消的“暂时跳过”。

两条路径现在严格分离：

- 忽略并继续上传：创建新的 FileAsset 和 FileVersion v1，不修改任何候选，不自动创建 PackageFile；随后回到 Stage 61A 的“添加已有文件”流程并自动选中新资产。
- 替换现有文件：必须明确选择一个候选，不创建 FileAsset，只在选中资产下增加 FileVersion 并切换当前版本；其他候选和既有 PackageFile 不变。

## CREATE_NEW API 契约

`POST /api/v1/file-uploads/initiate` 新增可选枚举字段 `duplicateResolution: "CREATE_NEW"`。

- 默认不传该字段时继续执行权威同名同类型检查，真实 API 返回 409 / `FILE_ASSET_NAME_CONFLICT`。
- 只有用户点击“忽略并继续上传”后前端才发送 `CREATE_NEW`。
- 该值存入本次 UploadSession，不是用户偏好或全局开关。
- DTO 拒绝其他枚举值；`targetFileAssetId` 与 `CREATE_NEW` 不能同时提交。
- 文件大小、扩展名、MIME、文件名、权限、存储和内容一致性校验不被绕过。
- 响应不公开 storageKey、绝对路径、数据库异常或敏感请求头。

## UploadSession 与 complete 幂等

新增 additive migration `20260729130000_add_upload_duplicate_resolution`，只给 `upload_sessions` 增加可空 `duplicateResolution VARCHAR(32)`，不删除、重命名或重写既有字段。

complete 阶段读取 UploadSession 的一次性决定：普通新资产仍重新检查冲突；`CREATE_NEW` session 跳过的只有重复冲突检查。重复 complete 继续复用已完成 session 中的同一 FileAsset/FileVersion，仓储事务 claim 防止并发重复完成。

真实数据库 E2E 新增覆盖：一个普通 v1 资产与一个显式 CREATE_NEW v1 资产得到不同 FileAsset ID；重复 complete 返回同一新资产和同一版本，最终只有 2 个资产和 2 个 v1。

## 审计

忽略冲突成功后写入 `file-upload:duplicate-conflict-override`。真实审计记录包含新 FileAsset ID、新 FileVersion ID、`resolution=CREATE_NEW`、冲突候选数量、actor、requestId、结果和时间；未包含文件正文、storageKey、绝对路径、token、密码或 DATABASE_URL。

## 冲突弹窗布局

候选卡片使用 `grid-template-columns: 20px minmax(0, 1fr)`：radio 固定为 18 x 18px，内容区 `min-width: 0` 并占据剩余宽度。此前巨大圆形的根因是维护表单的共享 input 最小高度规则覆盖 radio；现在通过组件作用域的宽度、高度和最小高度规则解除该继承。

文件信息分为文件名、类型/大小/更新时间、版本数/关联数、MIME 四行。MIME 使用 `overflow-wrap: anywhere`。整张卡片仍可选择；选中态保留蓝色边框、浅蓝背景和小号 radio。

真实桌面浏览器测量：视口 1280 x 720，弹窗内容宽 758px；两个候选卡片均为 726px，radio 均为 18 x 18px，内容区为 666px，卡片和弹窗均无横向溢出。真实窄窗口尺寸未能由当前浏览器控制面设置，因此保留为人工验收项。

## 前端状态流

- 多候选冲突不默认选择，替换按钮 disabled。
- “忽略并继续上传”不要求候选，显式用 `CREATE_NEW` 重跑完整上传流程。
- 成功后关闭冲突和上传弹窗，打开“添加已有文件”，新资产自动选中，“添加到知识包”可用。
- 成功提示为“文件已上传。已忽略同名文件冲突，请确认是否添加到当前知识包。”
- “暂不加入”继续只关闭绑定选择器，不删除新 FileAsset/FileVersion。
- 替换继续复用既有 FileAsset ID，并显示“新版本已上传并设为当前版本。”

## 修改文件

后端：

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260729130000_add_upload_duplicate_resolution/migration.sql`
- `backend/src/modules/file-upload/dto/initiate-file-upload.dto.ts`
- `backend/src/modules/file-upload/dto/initiate-file-upload.dto.spec.ts`
- `backend/src/modules/file-upload/file-upload.service.ts`
- `backend/src/modules/file-upload/file-upload.repository.ts`
- `backend/src/modules/file-upload/file-upload.service.spec.ts`
- `backend/src/modules/operation-audit/operation-audit.constants.ts`
- `backend/test/file-upload-real-db.e2e-spec.ts`

前端：

- `src/components/maintenance/FileUploadConflictModal.jsx`
- `src/components/maintenance/FileUploadConflictModal.test.js`
- `src/hooks/useMaintenanceController.js`
- `src/hooks/useMaintenanceController.test.js`
- `src/repositories/api/apiFileRepository.js`
- `src/repositories/api/apiFileRepository.test.js`
- `src/pages/MaintenancePage.jsx`
- `src/components/maintenance/MaintenanceEditor.jsx`
- `src/components/maintenance/PackageFileEditor.jsx`
- `src/styles.css`

## Migration 结果

- `prisma migrate dev` 因既有历史 migration 无法在全新 shadow database 中重放而失败；未执行 reset、db push 或 seed。
- 对现有 additive SQL 进行检查后，使用正式 `pnpm exec prisma migrate deploy` 应用成功。
- 最终 `prisma migrate status`：28 migrations found，Database schema is up to date。
- 未连接或修改 Ubuntu 数据库。

## 自动化测试

已通过：

- 前端 Stage 61C 定向测试：31/31。
- 后端 Stage 61C 定向测试：23/23。
- 前端完整测试：160/160。
- 前端 build：PASS。
- 后端完整 unit：46 suites / 415 tests。
- 后端真实数据库上传 E2E：2/2。
- 后端完整 E2E：23 suites / 92 tests。
- backend typecheck：PASS。
- backend build：PASS。
- backend lint：PASS。
- `prisma migrate status`：PASS。
- `git diff --check`：PASS。

真实数据库 E2E 首次使用了固定 `STAGE61C-DUPLICATE.docx`，被本轮浏览器验收已存在的同名资产按设计拒绝。测试随后改为随机前缀隔离文件名，重跑 2/2 通过；生产逻辑未为此放宽。

一次默认冲突 API 探针因从 backend 目录引用了错误的相对测试文件路径而发送了无效 size，返回 400；修正路径后同一正式 API 返回预期 409 / `FILE_ASSET_NAME_CONFLICT`，候选数为 2。该 400 不是浏览器或产品流程失败。

## 真实 API 与浏览器验收

地址：`http://localhost:5173/`，API 数据源，开发系统管理员身份。测试知识包为 `STAGE60B-ACCEPTANCE-20260728T073241Z`，测试文件只使用 `STAGE61C-DUPLICATE.docx`。

忽略并继续上传：

- 基线资产 `579df1c4-1831-4938-af1d-2ca15c0c5eae`：v1，58 B。
- 默认上传出现同名同类型冲突；用户无需选择候选即可点击“忽略并继续上传”。
- 新资产 `801e3e09-3c43-435a-b662-b4ee3513b259` 创建成功；新版本 `97dd0bcc-2169-406d-92a3-386231693e23` 为 v1，79 B。
- 新资产自动选中，“添加到知识包”可用；随后点击“暂不加入”，两份资产均保留且 PackageFile 均为 0。
- 基线资产仍为原 v1，未被修改；审计 action 与安全 metadata 可通过正式 API 读取。

替换：

- 第三次上传出现 2 个候选；默认无候选选中，替换按钮 disabled。
- 明确选择 58 B 的基线资产后执行替换。
- FileAsset 总数保持 2；基线新增 v2 `7bdcd47f-6fe0-4689-b40f-bd133c673dc1`，82 B，成为 current；原 v1 保留且不再为 current。
- 新资产保持单一 v1、79 B，不受影响。
- 两份资产的 PackageFile 数量仍为 0，没有自动绑定或重复关系。

接口核验：FileAsset、FileVersion、PackageFile、operation audit、health 和 readiness 的读取均为 HTTP 200；默认冲突为预期 HTTP 409。页面未出现 Internal server error，相关流程未出现非预期 400/500。

浏览器页面交互过程中未出现可见运行时错误；用户人工验收进一步确认真实窄窗口布局正常，Console 没有本功能相关运行时错误。未采集 Console 原始日志，不虚构具体日志条目。

## 数据前后对比

| 时点 | 同名 ACTIVE FileAsset | 基线资产版本 | 新资产版本 | PackageFile |
| --- | ---: | --- | --- | ---: |
| CREATE_NEW 前 | 1 | v1 / 58 B / current | 不存在 | 0 |
| CREATE_NEW 后 | 2 | v1 / 58 B / current | v1 / 79 B / current | 0 |
| 明确替换后 | 2 | v1 保留；v2 / 82 B / current | v1 / 79 B / current | 0 |

本地临时测试样本已在验收后移除。通过正式 API 创建的两份 Stage 61C FileAsset 和版本记录按要求保留；未删除或修改既有用户文件。

## Stage 61A / 61B 回归

- Stage 61A：上传后仍进入“添加已有文件”，新资产自动选中；“添加到知识包 / 暂不加入”语义未回退。
- Stage 61B：替换仍只增加 FileVersion；多候选必须明确选择；软删除、关联保护和其他测试继续通过。
- Stage 60F：当前 FileVersion 身份、PackageFile 检索标题和搜索字段语义未修改，相关完整测试继续通过。

## 未修改事项

- 未修改 FileAsset/FileVersion/PackageFile 身份职责和搜索语义。
- 未删除历史版本、既有文件或 PackageFile。
- 未执行 Prisma reset、db push、seed 或破坏性 SQL。
- 未连接 Ubuntu，未执行 release/rollback，未覆盖 final6-r3。
- 未开始 Stage 59I、Office 文件预览或其他阶段。
- 未执行 Git commit/push。

## 人工验收与下一步

用户已补充完成以下人工验收：

1. 窗口缩窄后两个候选均无横向溢出，radio 保持小圆点，MIME 正常换行。
2. 浏览器 Console 没有本功能相关运行时错误。

Stage 61C 已结束，可按独立指令回到 Stage 59 内网部署路线；不自动开始 Office 预览或其他业务阶段。
