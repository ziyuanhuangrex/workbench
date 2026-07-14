# Manufacturing Knowledge Workbench

制造解决方案组知识工作台，基于 React + Vite 构建。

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
VITE_DATA_SOURCE=local
VITE_API_BASE_URL=https://your-internal-api.example.com/api/v1
VITE_ENABLE_DEMO_DATA=false
VITE_ENABLE_MOCK_API=false
VITE_ENABLE_RESET_BUTTON=false
VITE_ENABLE_DEV_TOOLS=false
```

后续接入真实接口时，优先实现 `src/repositories/api/` 下的 API Repository，页面层无需直接感知后端地址。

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
LocalStorage Repository
  ↓
localStorage / 默认数据
```

说明：

- 页面不直接访问本地存储。
- `documentService` 仍然保留原有方法名，作为兼容门面，避免页面大规模改造。
- Service 层负责业务规则，例如知识包名称校验、重复判断、状态默认值和筛选增强。
- Repository 层只负责数据访问，例如读取、新增、更新、删除和订阅。
- 当前数据源由 `VITE_DATA_SOURCE=local` 控制，实际使用 LocalStorage Repository。
- `src/storage/localStorageClient.js` 是唯一封装本地存储读写的位置。
- `src/storage/storageKeys.js` 统一管理 storage key，保留 `workbench_knowledge_packs_v1` 以兼容已有数据。
- `src/mappers/` 负责兼容旧字段，例如 `documents/files`、`title/name`、`format/type`。
- 当前文件上传仅保存元数据，不保存 File 对象、Base64、blob URL 或真实文件内容。
- 文件模型已预留 `fileAssetId`、`fileVersionId`、上传状态、预览状态、病毒扫描状态、权限和对象存储位置字段。
- API Repository 已预留在 `src/repositories/api/`，当前不会启用真实后端。

未来接入公司内网 API 时，主要替换：

- `src/repositories/api/apiKnowledgePackageRepository.js`
- `src/repositories/api/apiProductRepository.js`
- `src/repositories/api/apiFileRepository.js`
- 必要时将 `VITE_DATA_SOURCE` 改为 `api`

注意：API Repository 未来通常会是异步实现，页面状态层需要再做一次异步化适配。

## 常用命令

```bash
npm run dev
npm run build
npm run preview
```
