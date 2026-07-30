# 部署说明

本项目由 React + Vite 静态前端、NestJS 后端、PostgreSQL、持久 uploads 和 LibreOffice Office 预览组成。前端构建产物位于 `dist/`；当前已验证的标准运行方式是 Ubuntu 原生 systemd + Nginx 部署。其他平台仍可作为后续适配目标，但不能只发布静态前端后宣称完整工作台可用。

## 当前支持

- Ubuntu 原生部署：已真实验证 systemd、Nginx、PostgreSQL、uploads、LibreOffice、备份、重启和标准回滚，是当前交接基线。
- Vercel、Docker、Kubernetes 或其他静态托管：只能承载前端或作为后续完整适配方案；必须另外提供后端、数据库、持久文件、Office 转换、认证和备份能力。
- 公司内网：应从 clean commit 构建标准 artifact，使用公司域名/TLS、数据库、文件路径、制品库、监控和 SSO 参数部署。

## 环境配置

部署到不同平台时优先修改 `.env.*` 或平台环境变量：

```bash
VITE_APP_ENV=production
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=https://your-internal-api.example.com/api/v1
VITE_ENABLE_DEMO_DATA=false
VITE_ENABLE_MOCK_API=false
VITE_ENABLE_RESET_BUTTON=false
VITE_ENABLE_DEV_TOOLS=false
```

说明：

- `VITE_API_BASE_URL`：后端 API 地址。迁移百度内网时主要修改此项。
- `VITE_DATA_SOURCE`：生产/验收部署使用 `api`；`local` 仅用于隔离前端开发。
- `VITE_ENABLE_DEMO_DATA`：是否启用演示数据。
- `VITE_ENABLE_MOCK_API`：是否允许本地 mock 写操作。
- `VITE_FILE_UPLOAD_MODE`：浏览器上传模式提示；真实文件上传、版本、下载和预览由后端 API 与持久 uploads 实现。
- `VITE_MAX_UPLOAD_SIZE` / `VITE_ALLOWED_FILE_TYPES`：仅用于浏览器端提示和基础校验，不代表安全边界。

所有 `VITE_` 变量都会暴露给浏览器。对象存储永久密钥、SSO 密钥和任何后端凭证必须由后端保管，不能写入前端环境变量。

## API Repository 替换位置

页面层统一调用 `documentService`，服务层通过 Repository Factory 切换数据源。接入百度内网 API 时，主要实现：

- `src/repositories/api/apiKnowledgePackageRepository.js`
- `src/repositories/api/apiProductRepository.js`
- `src/repositories/api/apiFileRepository.js`
- 必要时调整 `src/repositories/repositoryFactory.js` 的数据源选择策略。

页面、筛选逻辑和资料维护表单不需要直接感知 API 地址。

## 对象存储替换位置

当前 Ubuntu 基线使用后端 local storage driver，将真实原文件保存到受限持久 uploads。未来接入 OSS、MinIO、S3、NAS 或公司文件服务时，应保持 FileAsset/FileVersion 数据语义并替换存储适配层：

- 文件元数据：`src/repositories/api/apiFileRepository.js`
- 文件内容上传：可新增 `FileStorageRepository`，由 API Repository 调用内网文件服务。
- 资料维护页面仍只调用 service/repository，不直接写对象存储逻辑。

## SSO 接入位置

当前项目已有认证适配器和权限守卫基础，但 Ubuntu 验收环境仍使用 development provider 与开发身份头，不是正式公司认证。接入公司 SSO 时必须：

- 由公司身份管理员提供 OIDC/SAML/LDAP 或受信代理协议、issuer/metadata、回调、claims、组/角色映射、登出和轮换策略。
- 在隔离环境实现并验证认证 adapter，统一处理 token/cookie 或受信身份上下文。
- 禁用 development provider 和 `x-dev-user`，验证失效、禁用用户、权限与审计后再进入正式上线门禁。
- 不在页面组件中散落认证请求，不把 client secret 写入前端变量或 Git。

## Nginx 配置建议

SPA 静态部署需要将路由回退到 `index.html`：

```nginx
server {
  listen 80;
  server_name your-domain.example.com;

  root /usr/share/nginx/html;
  index index.html;

  location / {
    try_files $uri $uri/ /index.html;
  }

  location /api/ {
    proxy_pass https://your-internal-api.example.com/api/v1/;
  }
}
```

如果 API 使用独立域名，也可以不配置 `/api/` 代理，直接将 `VITE_API_BASE_URL` 配置为完整内网 API 地址。

## Docker 部署建议

推荐多阶段构建：

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
```

## Kubernetes 部署建议

- 使用 Docker 镜像发布静态站点。
- 通过 ConfigMap 管理 Nginx 配置。
- 通过 Ingress 暴露域名。
- API 地址建议在构建阶段通过 `.env.production` 注入；如果需要运行时切换，可后续增加运行时配置文件加载机制。

## 平台无关原则

- 不在代码中写死平台域名。
- 不在页面中直接读取平台环境变量。
- API 访问统一走 `appConfig.apiBaseUrl` 和 Repository。
- 文件存储统一走 Repository，不绑定特定云厂商。
