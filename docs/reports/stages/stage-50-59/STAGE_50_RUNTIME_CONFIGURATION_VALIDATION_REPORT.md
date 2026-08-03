# Stage 50：内网部署前运行配置校验与安全自检报告

## 1. 开发前配置现状

后端已经使用全局 `ConfigModule`、`validateEnvironment`、分域 loader 和 `AppConfigService`，启动建应用时执行校验；但旧校验遇到首个错误即停止，DATABASE_URL 只检查类型，CORS 只检查非空列表，数值没有上限，本地存储路径没有危险范围检查。解析器还会对非法数字静默回退，不过 ConfigModule 校验先执行，因此本阶段将严格校验集中在原有入口，没有创建第二套运行配置系统。

后端原有 production development-auth 阻止逻辑位于 AuthService 初始化阶段，晚于配置解析。本阶段将同一限制提前到集中校验。DATABASE_URL 缺失时 development/test 会跳过数据库连接；production 现在必须显式提供。

前端环境变量集中在 `appConfig.js`，之前枚举值基本按字符串接受，生产数据源可能从现有配置落到 local，API URL 有默认值，mock 的默认值虽为 false 但显式 true 不会阻止构建或运行。新增纯校验模块并在 appConfig 构造前执行。未修改 Vite proxy。

调查时仅查看真实环境文件的变量名和非敏感枚举状态，没有输出密码、Token、Cookie、完整数据库地址或其他秘密，也没有修改任何真实 `.env`。

## 2. 后端关键变量清单

- `NODE_ENV`：development/test/production。
- `PORT`：监听端口。
- `API_PREFIX`：API 路径前缀。
- `DATABASE_URL`：PostgreSQL 连接 URL。
- `CORS_ORIGINS`：逗号分隔的浏览器 origin。
- `AUTH_PROVIDER`：development/baidu-sso。
- `FILE_STORAGE_DRIVER`：当前仅 local。
- `FILE_STORAGE_LOCAL_ROOT`：本地存储根目录。
- `FILE_UPLOAD_MAX_SIZE_BYTES`：单文件上限。
- `FILE_UPLOAD_SESSION_TTL_SECONDS`：上传会话 TTL。
- `FILE_UPLOAD_ALLOWED_EXTENSIONS`、`FILE_UPLOAD_ALLOWED_MIME_TYPES`：上传白名单。
- `LOG_LEVEL`：error/warn/log/debug/verbose。
- `SERVICE_NAME`、`SERVICE_VERSION`：服务标识。

## 3. 前端关键变量清单

集中校验实际关键变量：`VITE_APP_ENV`、`VITE_DATA_SOURCE`、`VITE_API_BASE_URL`、`VITE_AUTH_PROVIDER`、`VITE_FILE_UPLOAD_MODE`、`VITE_ENABLE_MOCK_API`。其余已读取变量继续用于公开 UI 功能开关和上传提示，但本阶段未新增无用途变量。

支持 data source：api/local；支持前端认证 provider：development；支持上传模式：api/server/metadata-only（保留现有 development 配置的 server 值兼容）。

## 4. development、test、production 的差异

development/test 保留本地开发默认值：端口 3000、prefix `api/v1`、localhost CORS、development auth、local storage、`./var/uploads`；DATABASE_URL 可缺失，使现有不依赖数据库的 Jest 不受影响。

production 要求 DATABASE_URL、CORS_ORIGINS、FILE_STORAGE_LOCAL_ROOT 明确提供；禁止 development auth、CORS 通配符、占位凭据和危险存储根目录。前端 production 必须显式使用 API 数据源，禁止 mock API，API 模式必须有 base URL。local 模式只在非 production 环境允许且无需后端 URL。

## 5. 必填项和默认值

production 必填：DATABASE_URL、CORS_ORIGINS、FILE_STORAGE_LOCAL_ROOT；前端 production 必须提供有效 API 模式和 API base URL。其他变量保留安全或项目既有默认值，但仍接受枚举、格式和范围校验。

上传大小允许 1 至 1 GiB；TTL 允许 1 至 86400 秒；PORT 为 1 至 65535 的整数。默认上传大小为 10 MiB，默认 TTL 900 秒。

## 6. 占位值识别策略

production 对凭据和路径识别 `example`、`placeholder`、`replace-with`、`change-me`、`your-*`、`user:password` 和尖括号模板形式。错误只指出变量名及“缺失、格式非法、不支持、占位”等问题，不回显原值。示例文件仍故意使用明显占位值，确保未经替换不能通过 production 自检。

## 7. DATABASE_URL 脱敏策略

只接受 `postgresql:` 或 `postgres:` URL，并检查 host、username、database name；production 还要求非空且非占位的密码。解析失败和凭据失败消息不包含 URL、主机、用户名或密码。`config:check` 摘要完全不包含 DATABASE_URL。测试使用哨兵秘密确认错误消息不泄露秘密或完整 URL。

## 8. CORS 校验策略

逐项使用 URL 解析，只接受完整 HTTP(S) origin。拒绝 `*`、凭据、路径、query、fragment、非法协议和不可解析字符串。development 默认保留 `http://localhost:5173`；production 不提供值会失败。现有服务 `credentials:false` 未改变。

## 9. authentication provider 校验策略

后端保留现有 development/baidu-sso 配置枚举；前端当前只支持 development。production 使用 development auth 直接阻止配置自检和启动，理由是 x-dev-user 不能作为生产认证边界，警告不足以防止误部署。

当前项目尚未实现可运行的 baidu-sso adapter，因此虽然后端配置层可识别该预留值，真正 production 启动仍会在 AuthModule 拒绝 unsupported provider。本阶段按范围不开发 SSO/OIDC，并将其列为进入真实生产前的已知阻塞。

## 10. 文件存储路径安全策略

local driver 是唯一允许值。production 必须显式提供根目录；拒绝文件系统根目录、当前用户 HOME 根部及占位路径。校验只解析路径，不创建、删除、清空、移动或检查目录内容，也不回退到临时目录。自检摘要只显示 driver，不显示敏感本地路径。

## 11. config:check 使用方式

后端新增：

```bash
cd backend
pnpm config:check
```

命令复用启动时同一个 `validateEnvironment`。成功输出环境、端口、API prefix、CORS origin 数量、auth provider、storage driver；失败一次列出所有问题并返回 1。命令不加载 AppModule，不连接数据库、不执行 migration、不监听端口、不创建目录或修改文件。

## 12. example 文件修改

- `backend/.env.example`：补充 development/production 说明并明确 DATABASE_URL 是必须替换的示例。
- `.env.example`：说明 API 模式的 base URL 要求及保留 root-relative proxy 方式。
- `.env.docker.example`：补齐前端生产 data source、upload mode、mock 开关，提示先运行自检和替换占位值。
- `docs/deployment/INTRANET_DEPLOYMENT_GUIDE.md`：在构建/启动前加入无 Docker 的自检步骤、非敏感输出范围和认证限制。

未修改 `.env`、`.env.docker`、`.env.production`、`.env.development` 或 `.env.test` 等真实配置文件。

## 13. 修改和新增文件清单

修改：

- `backend/src/config/config-validation.ts`
- `backend/package.json`
- `src/config/appConfig.js`
- `backend/.env.example`
- `.env.example`
- `.env.docker.example`
- `docs/deployment/INTRANET_DEPLOYMENT_GUIDE.md`

新增：

- `backend/src/config/config-check.ts`
- `backend/src/config/config-validation.spec.ts`
- `src/config/runtimeConfigValidation.js`
- `src/config/runtimeConfigValidation.test.js`
- `docs/reports/stages/stage-50-59/STAGE_50_RUNTIME_CONFIGURATION_VALIDATION_REPORT.md`

## 14. 所有测试命令及真实结果

### 后端

1. `pnpm exec jest --config jest.config.cjs --runInBand src/config/config-validation.spec.ts`
   - 首次因新增正则中的 `/` 转义在补丁传递时丢失而编译失败；修复后通过：1 suite，16 tests。
2. `pnpm test --runInBand`
   - 通过：45 suites，397 tests。
3. `pnpm build`
   - 通过。
4. `pnpm typecheck`
   - 通过。
5. `pnpm lint`
   - 通过。
6. 安全 production fixture 执行 `pnpm config:check`
   - 通过，退出码 0；只输出六项非敏感摘要。
7. 同时包含非法 PORT、占位数据库凭据、CORS path、development auth、根目录存储、非法上传大小/TTL 的 fixture 执行 `pnpm config:check`
   - 按预期失败，退出码 1；一次列出七项错误且未回显数据库 URL 或密码。

### 前端

1. `node --test src/config/runtimeConfigValidation.test.js src/auth/authConfig.test.js`
   - 首次因新增正则 `/` 转义问题无法加载；修复后有一个“空 API URL”测试因 development 合理默认值而未抛错；调整为 production 缺失场景后通过：9/9。
2. `pnpm test`
   - 通过：133 tests。
3. `pnpm run build`
   - 通过：120 modules transformed。
4. 前端 lint
   - 未执行：根目录 package.json 没有 lint 脚本。
5. `git diff --check`
   - 通过。

## 15. 未执行或失败的验证

按要求未运行 Docker、Nginx、Compose，未连接数据库、未启动 HTTP 端口、未执行 migration/seed/db push/reset。未执行真实 production 启动，因为当前没有可用的正式认证 adapter，且本阶段禁止开发 SSO。没有浏览器人工检查配置错误界面。

## 16. 用户本机验收步骤

1. 从 example 复制到单独的临时部署配置，替换全部占位值，不修改或提交真实秘密。
2. 在 backend 目录以该临时环境运行 `pnpm config:check`，确认退出 0 且输出不含 DATABASE_URL、密码或存储路径。
3. 临时把 PORT 改为非法值并加入第二个 CORS path，确认一次显示两类错误并退出非零。
4. 临时使用 example 数据库密码，确认提示占位凭据但不回显密码。
5. 临时把存储根目录设为 `/` 或 HOME，确认拒绝且没有创建/删除文件。
6. 用 production 前端配置执行 build，并在静态资源实际加载时确认合法 API 配置正常。
7. 临时设置 production local data source 或 mock=true，确认前端在初始化时明确拒绝。
8. 核对 Vite development 的 `/api/v1` root-relative URL 仍通过现有代理。
9. 正式部署前完成可用 SSO adapter；不得将 development auth 作为生产绕过方案。

## 17. 已知限制

- 配置检查验证格式和明显危险值，不连接数据库，因此不能证明数据库可达或凭据有效。
- 不检查存储目录存在性、权限或磁盘容量，以避免自检产生文件系统副作用；部署运行用户仍需人工确认。
- placeholder 检测是受控启发式规则，不能衡量密码强度。
- 前端校验在浏览器 bundle 初始化时执行；Vite build 不执行应用模块，因此非法 production 环境可能完成打包但会在应用加载时明确失败。纯函数测试覆盖了 build 无法执行的非法场景。
- 当前 production development auth 被阻止，但正式 baidu-sso adapter 尚未实现；真实 production 启动仍被认证能力阻塞。
- `.env.docker.example` 继续展示 development auth 作为明显需替换项，因此直接照抄无法通过 production 自检，这是刻意的 fail-closed 行为。

## 18. 是否建议进入 Stage 51

配置校验代码、自检命令、示例文件、部署文档及所有非 Docker 自动化验证已完成并通过。由于正式 production 认证 adapter 尚未实现，不能将当前配置视为可直接生产上线；但这是既有范围限制而非本阶段校验缺陷。建议仅在 Stage 51 不假设已具备正式生产认证的前提下继续。

**Stage 50条件通过，仍有非阻塞问题。**
