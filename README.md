# Enterprise Knowledge Workbench

## English code sample

This project organizes enterprise knowledge packages and their related files, products, and business workflows. It includes a React/Vite frontend and a NestJS/Prisma backend with PostgreSQL.

For a concise reading sample, see [Knowledge Package Filtering](docs/code-sample/README.md). The selected JavaScript module has English comments and can be rendered as a two-page PDF. It demonstrates local metadata filtering and keyword matching; the backend API search is implemented separately.

企业内部知识工作台。当前代码包含 React/Vite 前端、NestJS/Prisma 后端、PostgreSQL 数据模型、受控文件上传与版本管理、搜索、权限、审计，以及通过 LibreOffice headless 转换的 DOCX/XLSX/PPTX 在线 PDF 预览。

当前 Ubuntu 虚拟机是“内网部署架构和业务闭环验收环境”，不是已经完成企业认证的正式生产环境。它仍使用 development authentication provider；在企业 SSO、正式域名/TLS、公司凭据、监控和备份责任完成接管前，不得向不受信任网络或真实生产用户开放。

> 新管理员和接手人员请从 [docs/handover/START_HERE.md](docs/handover/START_HERE.md) 开始。当前系统基线、阅读顺序、日常操作入口和正式上线差距均由该目录统一维护。

当前内网验收环境运行 `stage63a-operation-log-ui-20260731T034352Z-final10-r1`。文档总索引见 [docs/REPORT_INDEX.md](docs/REPORT_INDEX.md)；完整历史报告已归档到 [docs/reports](docs/reports/README.md)。

## 系统结构

```text
Browser
  -> Nginx (SPA + /api/v1 reverse proxy)
  -> NestJS backend (systemd, non-root)
     -> PostgreSQL
     -> persistent uploads
     -> LibreOffice headless -> derived PDF cache
```

关键目录：

- `src/`：前端页面、组件、hooks、service/repository 和认证适配。
- `backend/src/`：后端模块、配置、权限、文件访问与 Office 转换。
- `backend/prisma/`：Prisma schema、不可变 migration 和 seed（seed 仅限明确批准的开发/演示初始化）。
- `deploy/`：标准 artifact、发布、回滚、备份、健康检查、systemd、Nginx 和 tmpfiles 策略。
- `docs/handover/`：新管理员唯一入口、阅读包、当前基线、检查表和正式上线待办。
- `docs/deployment/`：管理员部署、发布、恢复、监控和事故响应手册。
- `docs/reports/`：完整历史 Stage 证据；不是当前操作手册。

## 本地开发

前端：

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm run build
pnpm dev
```

后端使用独立依赖目录。先按 `docs/development/LOCAL_POSTGRES_AUTH_SETUP_GUIDE.md` 准备专用本地 PostgreSQL 和被 Git 忽略的 `backend/.env`，再执行：

```bash
cd backend
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:migrate:deploy
pnpm test
pnpm typecheck
pnpm build
pnpm lint
pnpm start:dev
```

部署和共享数据库禁止使用 `migrate reset`、`migrate dev`、`db push` 或自动 seed。Office 真实转换还要求受控的 LibreOffice `soffice` 路径和独立 cache 目录；不配置转换器时，非 Office 功能仍可开发和测试。

## 环境变量

项目统一通过 `src/config/appConfig.js` 读取环境变量。业务代码、页面和组件不要直接读取 Vite 原始环境对象。

可复制 `.env.example` 为 `.env.local` 做本地私有配置。

| 变量 | 作用 |
| --- | --- |
| `VITE_APP_NAME` | 应用名称。 |
| `VITE_APP_ENV` | 当前运行环境，例如 `development`、`test`、`production`。 |
| `VITE_DATA_SOURCE` | 当前数据源，支持 `local` / `api`。当前默认使用 `local`。 |
| `VITE_API_BASE_URL` | 后端 API 地址。迁移到公司内网或生产环境时主要修改这里。 |
| `VITE_ENABLE_DEMO_DATA` | 是否启用默认演示知识包数据。 |
| `VITE_ENABLE_AI_ASSISTANT` | 是否显示右下角 AI 助手入口。 |
| `VITE_ENABLE_DEV_TOOLS` | 是否启用开发辅助入口。 |
| `VITE_ENABLE_RESET_BUTTON` | 是否显示“重置演示数据”按钮。 |
| `VITE_ENABLE_UPLOAD` | 是否开放资料维护中的本地文件选择入口。 |
| `VITE_ENABLE_MOCK_API` | 是否启用本地 Mock API 写操作。生产接入真实 API 后可关闭。 |
| `VITE_FILE_UPLOAD_MODE` | 文件上传模式。当前为 `metadata-only`，未来可切换为后端签发凭证直传。 |
| `VITE_MAX_UPLOAD_SIZE` | 前端上传大小提示与校验阈值，单位 byte。 |
| `VITE_ALLOWED_FILE_TYPES` | 前端允许选择的文件扩展名列表，用逗号分隔。 |

注意：所有 `VITE_` 开头变量都会暴露给浏览器。不要把对象存储 AccessKey、SecretKey、SSO 密钥或任何长期凭证写入 Vite 环境变量；浏览器端只能使用后端签发的临时上传凭证或临时访问 URL。

## 环境文件

- `.env.example`：示例配置，不填写真实内网地址。
- `.env.development`：本地开发配置。
- `.env.test`：测试环境配置。
- `.env.production`：生产构建配置。
- `.env.local` / `.env.*.local`：本地私有覆盖配置，已加入 `.gitignore`。

## 迁移到公司内网

通常只需要调整：

```bash
VITE_APP_ENV=production
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=https://your-internal-api.example.com/api/v1
VITE_ENABLE_DEMO_DATA=false
VITE_ENABLE_MOCK_API=false
VITE_ENABLE_RESET_BUTTON=false
VITE_ENABLE_DEV_TOOLS=false
```

当前 API repository 已接入 NestJS 后端。正式公司上线的主要剩余工作是公司基础设施与身份接管，而不是把页面切换到真实 API。

## 部署平台

当前项目不依赖特定平台运行时。`pnpm run build` 生成的 `dist/` 可以部署到 Vercel、Nginx、Docker、Kubernetes、普通 Linux 静态服务器或百度内网静态托管环境。

更多部署说明见：

- `docs/deployment.md`
- `docs/platform-audit.md`
- `docs/file-upload-readiness.md`

## 数据访问架构

当前项目已拆分为：

```text
页面 / Hooks
  ↓
documentService 兼容门面
  ↓
Service 层
  ↓
Repository Factory
  ↓
  API Repository / LocalStorage Repository
  ↓
  NestJS API / localStorage demo data
```

说明：

- 页面不直接访问本地存储。
- `documentService` 仍然保留原有方法名，作为兼容门面，避免页面大规模改造。
- Service 层负责业务规则，例如知识包名称校验、重复判断、状态默认值和筛选增强。
- Repository 层只负责数据访问，例如读取、新增、更新、删除和订阅。
- 数据源由 `VITE_DATA_SOURCE` 控制；Ubuntu 验收环境使用 `api`，本地纯前端演示可使用 `local`。
- `src/storage/localStorageClient.js` 是唯一封装本地存储读写的位置。
- `src/storage/storageKeys.js` 统一管理 storage key，保留 `workbench_knowledge_packs_v1` 以兼容已有数据。
- `src/mappers/` 负责兼容旧字段，例如 `documents/files`、`title/name`、`format/type`。
- `local` 模式的演示上传只保存元数据；`api` 模式通过受控 upload session 保存原文件并创建 FileAsset/FileVersion。
- 文件模型使用 `fileAssetId`、`fileVersionId` 区分资产身份与版本身份；storageKey 和内部路径不返回前端。
- API Repository 位于 `src/repositories/api/`，当前 Ubuntu 发布使用真实后端、PostgreSQL 和文件存储。

正式企业 SSO 应通过现有认证 adapter 边界接入，不应把 token、cookie 或身份解析散落到页面组件。

## 常用命令

```bash
pnpm dev
pnpm test
pnpm run build
```

生产发布不得使用 `vite preview`、开发服务器、`ts-node` 或 `pnpm` 作为 systemd 启动链。标准流程见 `docs/deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md`，管理员接管入口见 `docs/handover/START_HERE.md`。
